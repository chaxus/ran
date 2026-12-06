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
      'Inline <r-math latex="E = mc^2" /> and block:',
      '',
      '<r-math display latex="\\sum_{i=1}^n i"></r-math>',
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
    expect(html).toContain('<r-mermaid>graph LR; A-->B;</r-mermaid>');
  });

  it('exposes renderMathToHtml and slugifyHeading helpers', () => {
    expect(renderMathToHtml('a^2 + b^2 = c^2', false)).toContain('<math');
    expect(slugifyHeading('Hello World 2026!')).toBe('hello-world-2026');
    expect(slugifyHeading('零成本边缘认证')).toBe('零成本边缘认证');
    expect(slugifyHeading('Hello <code>world</code>')).toBe('hello-world');
    expect(slugifyHeading('<scr<script>ipt>')).not.toContain('script');
    expect(slugifyHeading('<'.repeat(50000))).toBe('section');
  });
});
