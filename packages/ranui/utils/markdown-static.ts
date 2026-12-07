/**
 * Build-time static Markdown → HTML renderer powered by ranui's existing
 * `marked`, `shiki`, and `temml` dependencies.
 *
 * Designed for SSG / Node build pipelines: compiles prose, dual-theme syntax
 * highlighting (`--shiki-light` / `--shiki-dark`), and native MathML at build
 * time so the browser ships 0 bytes of Markdown, highlighting, or math JS.
 */
import { Marked, Renderer } from 'marked';
import type { TokenizerAndRendererExtension, Tokens } from 'marked';
import { createHighlighter } from 'shiki';
import type { BundledLanguage, BundledTheme, Highlighter } from 'shiki';
import temml from 'temml';
import { escapeHtml } from 'ranuts/utils';

export interface StaticTocEntry {
  id: string;
  text: string;
  level: number;
}

export interface StaticMarkdownResult {
  html: string;
  toc: StaticTocEntry[];
}

export interface StaticMarkdownOptions {
  /** Shiki language IDs to preload. */
  langs?: readonly string[];
  /** Map fence labels to loaded language IDs (or `null` for plain text). */
  langAliases?: Readonly<Record<string, string | null>>;
  /** Dual-theme Shiki pair. Defaults to github-light-high-contrast / github-dark-default. */
  themes?: { light: string; dark: string };
  /** Optional Shiki color replacements per theme. */
  colorReplacements?: Record<string, Record<string, string>>;
  /** Custom fence handlers (e.g. `mermaid` -> `<r-mermaid>`). Return `null` to fall back to Shiki. */
  fences?: Readonly<Record<string, (code: string, info: string) => string | null>>;
  /** Optional wrapper around highlighted `<pre>` blocks (e.g. copy button chrome). */
  wrapCode?: (html: string, lang: string | null) => string;
  /** Rewrite link hrefs before rendering. */
  resolveLink?: (href: string) => string;
  /** Custom `<img>` renderer. Return `null` to use the default `<img>` tag. */
  renderImage?: (src: string, alt: string, title?: string | null) => string | null;
  /** Add `<a class="heading-anchor" href="#id">#</a>` to h2/h3/h4 headings. Defaults to `true`. */
  headingAnchor?: boolean;
  /** Compile `<r-math>` tags and `math`/`latex` fenced code blocks to native MathML via temml. Defaults to `true`. */
  renderMath?: boolean;
  /** Heading levels to collect in `toc`. Defaults to `[2]`. */
  tocLevels?: readonly number[];
}

export interface StaticMarkdownRenderer {
  render(source: string): StaticMarkdownResult;
}

export const DEFAULT_STATIC_LANGS = [
  'ts',
  'js',
  'tsx',
  'jsx',
  'shell',
  'java',
  'html',
  'json',
  'css',
  'sql',
  'xml',
  'vue',
  'less',
  'scss',
  'yaml',
  'markdown',
  'haskell',
  'rust',
  'python',
] as const;

const DEFAULT_ALIASES: Record<string, string | null> = {
  typescript: 'ts',
  javascript: 'js',
  sh: 'shell',
  bash: 'shell',
  ssh: 'shell',
  yml: 'yaml',
  md: 'markdown',
  conf: 'shell',
  plain: null,
  text: null,
  txt: null,
};

export interface RenderMathOptions {
  /** Temml macro map (`{ "\\RR": "\\mathbb{R}" }`). */
  macros?: Record<string, string>;
  /** Soft line-breaking mode forwarded to Temml. */
  wrap?: 'none' | 'tex' | '=';
  /** Embed `<annotation encoding="application/x-tex">` in MathML. Defaults to `true`. */
  annotate?: boolean;
}

/** Render LaTeX to native MathML at build time (zero client JS). */
export const renderMathToHtml = (latex: string, displayMode = false, options: RenderMathOptions = {}): string => {
  const temmlOptions: Record<string, unknown> = {
    displayMode,
    throwOnError: false,
    annotate: options.annotate ?? true,
  };
  if (options.macros) temmlOptions.macros = options.macros;
  if (options.wrap) temmlOptions.wrap = options.wrap;
  return temml.renderToString(latex, temmlOptions);
};

/** Strip HTML tags in a single linear pass (avoids ReDoS and nested-tag reassembly). */
const stripHtmlTags = (input: string): string => {
  let out = '';
  let pos = 0;
  while (pos < input.length) {
    const lt = input.indexOf('<', pos);
    if (lt === -1) {
      out += input.slice(pos);
      break;
    }
    out += input.slice(pos, lt);
    const gt = input.indexOf('>', lt + 1);
    if (gt === -1) {
      out += input.slice(lt);
      break;
    }
    pos = gt + 1;
  }
  return out;
};

/** URL-safe heading slug preserving CJK characters. */
export const slugifyHeading = (text: string): string => {
  const slug = stripHtmlTags(text.toLowerCase())
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .trim()
    .replace(/\s+/g, '-');
  return slug || 'section';
};

const unescapeAttr = (s: string): string =>
  s
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');

interface ParsedRMathTag {
  raw: string;
  end: number;
  latex: string;
  displayMode: boolean;
  macros?: Record<string, string>;
  wrap?: 'none' | 'tex' | '=';
}

const isHtmlSpace = (ch: string): boolean => ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r' || ch === '\f';

/**
 * Parse an `<r-math ...>` tag (self-closing or `<r-math ...>...</r-math>`) starting at offset 0.
 * Linear single-pass scanner: avoids ReDoS and handles `>` inside quoted attribute values.
 * Contract matches runtime `<r-math>` (`components/math/index.ts`): `display` defaults to `'block'`;
 * `display="inline"` selects inline mode; `latex` attribute is URI-decoded with textContent fallback.
 */
const parseRMathTagAt = (src: string): ParsedRMathTag | null => {
  const tagPrefix = '<r-math';
  if (src.length < tagPrefix.length + 1) return null;
  if (src.slice(0, tagPrefix.length).toLowerCase() !== tagPrefix) return null;

  const boundary = src[tagPrefix.length];
  if (!isHtmlSpace(boundary) && boundary !== '>' && boundary !== '/') return null;

  const attrs = new Map<string, string>();
  let pos = tagPrefix.length;
  let selfClosing = false;
  let openEnd = -1;

  while (pos < src.length) {
    while (pos < src.length && isHtmlSpace(src[pos])) pos++;
    if (pos >= src.length) return null;

    if (src[pos] === '>') {
      openEnd = pos + 1;
      break;
    }
    if (src[pos] === '/' && src[pos + 1] === '>') {
      selfClosing = true;
      openEnd = pos + 2;
      break;
    }

    const nameStart = pos;
    while (pos < src.length && !isHtmlSpace(src[pos]) && src[pos] !== '=' && src[pos] !== '>' && src[pos] !== '/') {
      pos++;
    }
    if (pos === nameStart) return null;
    const attrName = src.slice(nameStart, pos).toLowerCase();

    while (pos < src.length && isHtmlSpace(src[pos])) pos++;

    let attrValue = '';
    if (src[pos] === '=') {
      pos++;
      while (pos < src.length && isHtmlSpace(src[pos])) pos++;
      if (pos >= src.length) return null;

      const quote = src[pos];
      if (quote === '"' || quote === "'") {
        pos++;
        const valStart = pos;
        const closeQuote = src.indexOf(quote, pos);
        if (closeQuote === -1) return null;
        attrValue = src.slice(valStart, closeQuote);
        pos = closeQuote + 1;
      } else {
        const valStart = pos;
        while (pos < src.length && !isHtmlSpace(src[pos]) && src[pos] !== '>') {
          if (src[pos] === '/' && src[pos + 1] === '>') break;
          pos++;
        }
        attrValue = src.slice(valStart, pos);
      }
    }
    attrs.set(attrName, attrValue);
  }

  if (openEnd === -1) return null;

  let body = '';
  let end = openEnd;

  if (!selfClosing) {
    const closePrefix = '</r-math';
    const lower = src.toLowerCase();
    let searchFrom = openEnd;
    let closeStart = -1;
    let closeEnd = -1;
    while (searchFrom < src.length) {
      const idx = lower.indexOf(closePrefix, searchFrom);
      if (idx === -1) return null;
      let cursor = idx + closePrefix.length;
      while (cursor < src.length && isHtmlSpace(src[cursor])) cursor++;
      if (src[cursor] === '>') {
        closeStart = idx;
        closeEnd = cursor + 1;
        break;
      }
      searchFrom = idx + closePrefix.length;
    }
    if (closeStart === -1 || closeEnd === -1) return null;
    body = src.slice(openEnd, closeStart);
    end = closeEnd;
  }

  const displayAttr = attrs.get('display')?.trim().toLowerCase();
  const displayMode = displayAttr !== 'inline';

  let latex = '';
  if (attrs.has('latex')) {
    const rawAttr = unescapeAttr(attrs.get('latex') ?? '');
    try {
      latex = decodeURIComponent(rawAttr);
    } catch {
      latex = rawAttr;
    }
  } else {
    latex = body.trim();
  }

  let macros: Record<string, string> | undefined;
  const rawMacros = attrs.get('macros');
  if (rawMacros) {
    try {
      const parsed = JSON.parse(unescapeAttr(rawMacros));
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        macros = parsed as Record<string, string>;
      }
    } catch {
      // Invalid macros JSON is ignored, matching runtime <r-math>.
    }
  }

  const rawWrap = attrs.get('wrap')?.trim();
  const wrap: 'none' | 'tex' | '=' | undefined =
    rawWrap === 'none' || rawWrap === 'tex' || rawWrap === '=' ? rawWrap : undefined;

  return {
    raw: src.slice(0, end),
    end,
    latex,
    displayMode,
    macros,
    wrap,
  };
};

interface RMathToken extends Tokens.Generic {
  type: 'rMathBlock' | 'rMathInline';
  raw: string;
  latex: string;
  displayMode: boolean;
  macros?: Record<string, string>;
  wrap?: 'none' | 'tex' | '=';
}

const findNextRMathIndex = (src: string): number => {
  const lower = src.toLowerCase();
  let pos = 0;
  while (pos < lower.length) {
    const idx = lower.indexOf('<r-math', pos);
    if (idx === -1) return -1;
    const next = lower[idx + 7];
    if (next && (isHtmlSpace(next) || next === '>' || next === '/')) return idx;
    pos = idx + 7;
  }
  return -1;
};

const rMathBlockExtension: TokenizerAndRendererExtension = {
  name: 'rMathBlock',
  level: 'block',
  start(src: string): number | undefined {
    const match = src.match(/(?:^|\n)[ \t]{0,3}<r-math(?=[\s/>])/i);
    if (!match || match.index === undefined) return undefined;
    return match[0].startsWith('\n') ? match.index + 1 : match.index;
  },
  tokenizer(src: string): RMathToken | undefined {
    let indent = 0;
    while (indent < 3 && indent < src.length && (src[indent] === ' ' || src[indent] === '\t')) {
      indent++;
    }
    const parsed = parseRMathTagAt(src.slice(indent));
    if (!parsed || !parsed.displayMode) return undefined;

    let tail = indent + parsed.end;
    while (tail < src.length && (src[tail] === ' ' || src[tail] === '\t')) tail++;
    if (tail < src.length) {
      if (src[tail] === '\r' && src[tail + 1] === '\n') tail += 2;
      else if (src[tail] === '\n') tail += 1;
      else return undefined;
    }

    return {
      type: 'rMathBlock',
      raw: src.slice(0, tail),
      latex: parsed.latex,
      displayMode: true,
      macros: parsed.macros,
      wrap: parsed.wrap,
    };
  },
  renderer(token): string {
    const t = token as RMathToken;
    if (!t.latex) return '';
    return `${renderMathToHtml(t.latex, true, { macros: t.macros, wrap: t.wrap })}\n`;
  },
};

const rMathInlineExtension: TokenizerAndRendererExtension = {
  name: 'rMathInline',
  level: 'inline',
  start(src: string): number | undefined {
    const idx = findNextRMathIndex(src);
    return idx === -1 ? undefined : idx;
  },
  tokenizer(src: string): RMathToken | undefined {
    const parsed = parseRMathTagAt(src);
    if (!parsed) return undefined;
    return {
      type: 'rMathInline',
      raw: parsed.raw,
      latex: parsed.latex,
      displayMode: parsed.displayMode,
      macros: parsed.macros,
      wrap: parsed.wrap,
    };
  },
  renderer(token): string {
    const t = token as RMathToken;
    if (!t.latex) return '';
    return renderMathToHtml(t.latex, t.displayMode, { macros: t.macros, wrap: t.wrap });
  },
};

/**
 * Create a reusable build-time Markdown renderer backed by `marked`, `shiki`, and `temml`.
 */
export async function createStaticMarkdown(options: StaticMarkdownOptions = {}): Promise<StaticMarkdownRenderer> {
  const langs = [...(options.langs ?? DEFAULT_STATIC_LANGS)];
  const aliases: Record<string, string | null> = { ...DEFAULT_ALIASES, ...options.langAliases };
  const themes = options.themes ?? { light: 'github-light-high-contrast', dark: 'github-dark-default' };
  const headingAnchor = options.headingAnchor ?? true;
  const renderMath = options.renderMath ?? true;
  const tocLevels = new Set(options.tocLevels ?? [2]);

  const highlighter: Highlighter = await createHighlighter({
    themes: [themes.light as BundledTheme, themes.dark as BundledTheme],
    langs: langs as BundledLanguage[],
  });

  const resolveLang = (raw: string): string | null => {
    const key = raw.trim().toLowerCase();
    if (!key) return null;
    if (key in aliases) return aliases[key] ?? null;
    return langs.includes(key) ? key : null;
  };

  return {
    render(source: string): StaticMarkdownResult {
      const toc: StaticTocEntry[] = [];
      const usedIds = new Map<string, number>();

      const uniqueId = (rawText: string): string => {
        const base = slugifyHeading(rawText);
        const count = usedIds.get(base) ?? 0;
        usedIds.set(base, count + 1);
        return count === 0 ? base : `${base}-${count}`;
      };

      const renderer = new Renderer();

      renderer.heading = function (this: Renderer, { tokens, depth }: Tokens.Heading): string {
        const inner = this.parser.parseInline(tokens);
        const plain = stripHtmlTags(inner).trim();
        const id = uniqueId(plain);
        if (tocLevels.has(depth)) {
          toc.push({ id, text: plain, level: depth });
        }
        const anchor =
          headingAnchor && depth >= 2 && depth <= 4
            ? ` <a class="heading-anchor" href="#${escapeHtml(id)}" aria-hidden="true">#</a>`
            : '';
        return `<h${depth} id="${escapeHtml(id)}">${inner}${anchor}</h${depth}>\n`;
      };

      renderer.code = ({ text, lang: rawInfo }: Tokens.Code): string => {
        const info = (rawInfo ?? '').trim();
        const key = info.split(/\s+/)[0]?.toLowerCase() ?? '';
        const customFence = options.fences?.[key];
        if (customFence) {
          const rendered = customFence(text, info);
          if (rendered !== null) return rendered;
        }
        if (renderMath && (key === 'math' || key === 'latex')) {
          const sourceLatex = text.trim();
          return sourceLatex ? `${renderMathToHtml(sourceLatex, true)}\n` : '';
        }
        const lang = resolveLang(key);
        const highlighted = lang
          ? highlighter.codeToHtml(text, {
              lang,
              themes,
              defaultColor: false,
              ...(options.colorReplacements ? { colorReplacements: options.colorReplacements } : {}),
            })
          : `<pre><code>${escapeHtml(text)}</code></pre>`;
        return options.wrapCode ? options.wrapCode(highlighted, lang) : highlighted;
      };

      renderer.link = function (this: Renderer, { href, title, tokens }: Tokens.Link): string {
        const resolved = options.resolveLink ? options.resolveLink(href) : href;
        const inner = this.parser.parseInline(tokens);
        const titleAttr = title ? ` title="${escapeHtml(title)}"` : '';
        const ext = /^https?:\/\//i.test(resolved) ? ' target="_blank" rel="noopener noreferrer"' : '';
        return `<a href="${escapeHtml(resolved)}"${titleAttr}${ext}>${inner}</a>`;
      };

      renderer.image = ({ href, title, text }: Tokens.Image): string => {
        if (options.renderImage) {
          const custom = options.renderImage(href, text, title);
          if (custom !== null) return custom;
        }
        const titleAttr = title ? ` title="${escapeHtml(title)}"` : '';
        return `<img src="${escapeHtml(href)}" alt="${escapeHtml(text)}"${titleAttr} loading="lazy" decoding="async">`;
      };

      const marked = new Marked({ gfm: true, breaks: false, renderer });
      if (renderMath) {
        marked.use({ extensions: [rMathBlockExtension, rMathInlineExtension] });
      }
      const html = marked.parse(source) as string;
      return { html, toc };
    },
  };
}
