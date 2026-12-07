// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { createStaticMarkdown, renderMathToHtml, slugifyHeading } from '../../markdown-static';

describe('ranui/markdown-static', () => {
  it('renders headings, TOC, dual-theme shiki code, and <r-math> MathML', async () => {
    const md = await createStaticMarkdown({
      langs: ['ts'],
      fences: {
        mermaid: (code) => `<r-mermaid>${code}</r-mermaid>`,
      },
      wrapCode: (html) => `<div class="code-wrap">${html}</div>`,
    });

    const src = [
      '## 架构概览',
      '',
      'Inline <r-math display="inline" latex="E = mc^2" /> and block:',
      '',
      '<r-math latex="\\sum_{i=1}^n i"></r-math>',
      '',
      '```ts',
      'const x: number = 42;',
      '```',
      '',
      '```mermaid',
      'graph LR; A-->B;',
      '```',
    ].join('\n');

    const { html, toc } = md.render(src);
    expect(toc).toEqual([{ id: '架构概览', text: '架构概览', level: 2 }]);
    expect(html).toContain('id="架构概览"');
    expect(html).toContain('class="heading-anchor"');
    expect(html).toContain('<div class="code-wrap">');
    expect(html).toContain('--shiki-light');
    expect(html).toContain('--shiki-dark');
    expect(html).toContain('<math');
    expect(html).toContain('display="block"');
    expect(html).toContain('<r-mermaid>graph LR; A-->B;</r-mermaid>');
  });

  it('aligns <r-math> display semantics with the runtime component contract', async () => {
    const md = await createStaticMarkdown({ langs: [] });

    // Default (no display attr) → block math, not wrapped in <p>
    const blockOut = md.render('<r-math latex="x^2 + y^2 = z^2"></r-math>').html;
    expect(blockOut).toContain('display="block"');
    expect(blockOut).not.toContain('<p>');
    expect(blockOut).toContain('<annotation encoding="application/x-tex">x^2 + y^2 = z^2</annotation>');

    // Explicit display="block" or bare display → block math
    expect(md.render('<r-math display="block" latex="a+b"></r-math>').html).toContain('display="block"');
    expect(md.render('<r-math display latex="a+b"></r-math>').html).toContain('display="block"');

    // Explicit display="inline" → inline math inside <p> (must NOT emit display="block")
    const inlineOut = md.render(
      '向量 <r-math display="inline" latex="\\hat{i}"></r-math> 和 <r-math display="inline" latex="\\hat{j}" />',
    ).html;
    expect(inlineOut).toContain('<p>向量 <math');
    expect(inlineOut).not.toContain('display="block"');

    // style attribute containing "display" must not override the display HTML attribute
    const inlineWithStyle = md.render('A <r-math display="inline" style="display: block;" latex="x"></r-math> B').html;
    expect(inlineWithStyle).not.toContain('display="block"');
  });

  it('supports <r-math> body text without Markdown mangling, URI-encoded latex, comparisons, and macros', async () => {
    const md = await createStaticMarkdown({ langs: [] });

    // Body text preserves underscores and matrix linebreaks (\\) before marked parses inline Markdown
    const bodyOut = md.render('<r-math>\\begin{bmatrix} a_1 \\\\ b_2 \\end{bmatrix}</r-math>').html;
    expect(bodyOut).toContain('display="block"');
    expect(bodyOut).not.toContain('<em>');
    expect(bodyOut).toContain('a_1');
    expect(bodyOut).toContain('b_2');

    // Inline body text also preserves underscores
    const inlineBodyOut = md.render('Cost <r-math display="inline">r_i = \\alpha_i + \\beta_i r_m</r-math>.').html;
    expect(inlineBodyOut).not.toContain('<em>');
    expect(inlineBodyOut).not.toContain('display="block"');

    // URI-encoded latex attribute and `>` inside quoted latex attribute
    const encoded = encodeURIComponent('\\frac{1}{2}');
    expect(md.render(`<r-math display="inline" latex="${encoded}"></r-math>`).html).toContain('<mfrac>');
    expect(md.render('<r-math display="inline" latex="At^2+Bt+C>=0"></r-math>').html).toContain('<math');

    // macros attribute forwarded to temml
    const macroOut = md.render(
      '<r-math display="inline" macros=\'{"\\\\RR":"\\\\mathbb{R}"}\' latex="x \\in \\RR"></r-math>',
    ).html;
    expect(macroOut).toContain('ℝ');
  });

  it('compiles ```math and ```latex fences to block MathML while keeping prose $ and code spans untouched', async () => {
    const md = await createStaticMarkdown({ langs: ['html'] });

    const src = [
      'Price is $100 to $200 and $$literal$$.',
      '',
      'Inline code: `<r-math latex="x^2" />`',
      '',
      '```html',
      '<r-math latex="x^2"></r-math>',
      '```',
      '',
      '```math',
      '\\int_0^1 x\\,dx = \\frac{1}{2}',
      '```',
      '',
      '```latex',
      'e^{i\\pi} + 1 = 0',
      '```',
    ].join('\n');

    const { html } = md.render(src);
    expect(html).toContain('$100 to $200 and $$literal$$.');
    expect(html).toContain('<code>&lt;r-math latex=&quot;x^2&quot; /&gt;</code>');
    expect(html).toContain('shiki');
    expect(html).toContain('<mfrac>');
    expect(html).toContain('e^{i\\pi} + 1 = 0');
  });

  it('respects custom math fence handlers and renderMath: false', async () => {
    const customMd = await createStaticMarkdown({
      langs: [],
      fences: { math: (code) => `<div class="custom-math">${code.trim()}</div>` },
    });
    expect(customMd.render('```math\nx^2\n```').html).toBe('<div class="custom-math">x^2</div>');

    const disabledMd = await createStaticMarkdown({ langs: [], renderMath: false });
    const out = disabledMd.render('<r-math latex="x^2"></r-math>\n\n```math\nx^2\n```').html;
    expect(out).not.toContain('<math');
    expect(out).toContain('<r-math latex="x^2"></r-math>');
    expect(out).toContain('<pre><code>x^2</code></pre>');
  });

  it('exposes renderMathToHtml and slugifyHeading helpers', () => {
    expect(renderMathToHtml('a^2 + b^2 = c^2', false)).toContain('<math');
    expect(renderMathToHtml('x^2', true)).toContain('display="block"');
    expect(renderMathToHtml('\\RR', false, { macros: { '\\RR': '\\mathbb{R}' } })).toContain('ℝ');
    expect(slugifyHeading('Hello World 2026!')).toBe('hello-world-2026');
    expect(slugifyHeading('零成本边缘认证')).toBe('零成本边缘认证');
    expect(slugifyHeading('Hello <code>world</code>')).toBe('hello-world');
    expect(slugifyHeading('<scr<script>ipt>')).not.toContain('script');
    expect(slugifyHeading('<'.repeat(50000))).toBe('section');
  });
});
