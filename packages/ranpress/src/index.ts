/**
 * The static site generator behind ran.chaxus.com.
 *
 * It is mechanism, not policy. It knows how to parse frontmatter, render markdown to
 * documentation-grade HTML, walk a content tree, put bytes on disk in the right order,
 * serve them the way the host will, and refuse to publish output that contradicts
 * itself. It has no opinion about what a page is, what URL it gets, or what it looks
 * like — those live in the consuming application.
 */
export { parseFrontmatter } from './frontmatter.ts';
export type { Frontmatter, FrontmatterValue, ParsedFile } from './frontmatter.ts';

export { createMarkdown, slugify, truncate, DEFAULT_LANGS } from './markdown.ts';
export type { ComponentRenderer, MarkdownOptions, MarkdownRenderer, RenderedMarkdown, TocEntry } from './markdown.ts';

export { readSources } from './discover.ts';
export type { SourceFile, WalkOptions } from './discover.ts';

export { prepareDist, writeOut, dropViteManifest } from './driver.ts';
export type { Assets, PrepareOptions } from './driver.ts';

export { verifyDist, verifyOrExit } from './verify.ts';
export type { VerifyOptions, Failure } from './verify.ts';

export { createDevServer, createPreviewServer } from './serve.ts';
export type { DevServerOptions, PreviewServer, ServeOptions, WatchTarget } from './serve.ts';

export { createBuildCache } from './cache.ts';
export type { BuildCache, CacheStats } from './cache.ts';

export {
  resolveHost,
  followRedirects,
  isExternal,
  matchRedirect,
  parseRedirects,
  readRedirects,
  MIME,
} from './host.ts';
export type { HostResolution, RedirectRule } from './host.ts';

export { renderSitemap } from './feeds.ts';
export type { SitemapEntry } from './feeds.ts';

export { buildIndex, tokenize, SEARCH_FIELDS } from './search.ts';
export type { IndexablePage, SearchDoc } from './search.ts';
export type { Section } from './markdown.ts';
