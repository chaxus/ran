/**
 * Build-time static Markdown → HTML renderer powered by ranui's existing
 * `marked`, `shiki`, and `temml` dependencies.
 *
 * Designed for SSG / Node build pipelines: compiles prose, dual-theme syntax
 * highlighting (`--shiki-light` / `--shiki-dark`), and native MathML at build
 * time so the browser ships 0 bytes of Markdown, highlighting, or math JS.
 */
import { Marked, Renderer } from 'marked';
import type { Tokens } from 'marked';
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
  /** Compile `<r-math latex="...">` tags and `$$...$$` blocks to native MathML via temml. Defaults to `true`. */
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

/** Render LaTeX to native MathML at build time (zero client JS). */
export const renderMathToHtml = (latex: string, displayMode = false): string =>
  temml.renderToString(latex, { displayMode, throwOnError: false });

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

/** Replace `<r-math ... latex="...">` tags outside `<pre>/<code>` with build-time MathML. */
const compileRMathTags = (html: string): string =>
  html.replace(
    /<r-math\b([^>]*?)\blatex=(["'])([\s\S]*?)\2([^>]*)(?:\/>|><\/r-math>)/gi,
    (_whole, before: string, _quote: string, rawLatex: string, after: string) => {
      const attrs = `${before} ${after}`;
      const displayMode = /\bdisplay\b/i.test(attrs);
      return renderMathToHtml(unescapeAttr(rawLatex), displayMode);
    },
  );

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
      let html = marked.parse(source) as string;
      if (renderMath) {
        html = compileRMathTags(html);
      }
      return { html, toc };
    },
  };
}
