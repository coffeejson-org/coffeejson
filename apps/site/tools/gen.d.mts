import type { BeanEntry, IndexEntry } from "../src/lib/filter";

/** One catalog entry paired with its validated document, in catalog order. */
export interface CorpusDoc {
  entry: {
    slug: string;
    attribution: { source_label: string; transcribed: string };
  };
  doc: unknown;
}
/** One entry PER RECIPE — a document carrying several yields several cards. */
export declare function buildIndex(corpus?: readonly CorpusDoc[]): IndexEntry[];
/** Projects the corpus by bag. Takes an explicit corpus so the rules are testable. */
export declare function buildBeansIndex(
  corpus?: readonly CorpusDoc[],
): BeanEntry[];
export declare function encodePayload(doc: unknown): string;

export declare const SITE_URL: string;
/** The trailing-slash share prefix the site emits. */
export declare const SHARE_PATH: string;
/** The longest link a QR code may carry before it is too dense to scan well. */
export declare const DENSE_URL: number;
/** The compressed share link a QR code carries, from a plain payload. */
export declare function demoUrl(payload: string): string;
/** The indexable URL set — both the sitemap and the robots test derive from it. */
export declare const INDEXABLE_PATHS: readonly string[];
export declare function indexableUrls(): string[];
/** Source paths of each hand-written page. A directory includes all files under it. */
export declare const PAGE_SOURCES: Readonly<Record<string, readonly string[]>>;
/** Each sitemap URL → the source paths of its content. */
export declare function pageSources(
  index?: readonly IndexEntry[],
  beans?: readonly BeanEntry[],
): Map<string, readonly string[]>;
/** A corpus document's projection and JSON-LD, as one comparable string; null for no file. */
export declare function renderedContent(text: string | null): string | null;
/**
 * Parses `git log --name-only --format="@%ct %H"` into path → newest commit time
 * (Unix seconds). With `read`, a corpus document dates from the newest commit that
 * changed what it renders.
 */
export declare function parseGitLog(
  log: string,
  read?: (revs: string[]) => Map<string, string | null>,
): Map<string, number>;
/** The commit time of each path. `null` for a shallow clone or when git fails. */
export declare function lastCommitTimes(
  cwd?: string,
): Map<string, number> | null;
/** `YYYY-MM-DD` of the newest commit to any source, or undefined. */
export declare function lastmodOf(
  sources: readonly string[],
  times: ReadonlyMap<string, number>,
): string | undefined;
export declare function sitemapLastmods(
  sources?: ReadonlyMap<string, readonly string[]>,
  times?: ReadonlyMap<string, number> | null,
): Map<string, string>;
export declare function buildSitemap(
  urls?: readonly string[],
  lastmods?: ReadonlyMap<string, string>,
): string;
export declare function buildLlmsTxt(): string;
/** `/agents.md` — this site described for an agent, with the guide inlined. */
export declare function buildAgentsMd(guide?: string): string;
export declare function buildLlmsFullTxt(
  read?: (path: string) => string,
): string;

/** One generated page per corpus DOCUMENT — the counterpart to buildIndex's per-recipe cards. */
export interface CorpusPage {
  slug: string;
  /** `/recipes/<slug>/` — the canonical, and the directory the file is written to. */
  path: string;
  html: string;
}
export declare function corpusPagePath(slug: string): string;
/** Document slugs that produce at least one recipe card, in catalog order. */
export declare function corpusPageSlugs(
  index?: readonly IndexEntry[],
): string[];
export declare function corpusPageUrls(index?: readonly IndexEntry[]): string[];
/** The hand-written pages plus every corpus AND bean page — what the sitemap advertises. */
export declare function allIndexableUrls(
  index?: readonly IndexEntry[],
  beans?: readonly BeanEntry[],
): string[];
export declare function corpusPageMeta(
  entry: CorpusDoc["entry"],
  doc: unknown,
): { title: string; description: string };
/** `beans` supplies the bag's page, which "The bag" links where one is built. */
export declare function buildCorpusPage(
  entry: CorpusDoc["entry"],
  doc: unknown,
  beans?: readonly BeanEntry[],
): string;
export declare function buildCorpusPages(
  corpus?: readonly CorpusDoc[],
  index?: readonly IndexEntry[],
  beans?: readonly BeanEntry[],
): CorpusPage[];

/**
 * The bean half of the corpus: one page per bean IDENTITY, not per document.
 *
 * `beanPageSlug` throws (via the build's `die`) on a roaster absent from the
 * table, and on a non-Latin bean name whose document slug cannot supply the
 * bean half — both are cases where inventing an answer is worse than stopping.
 */
export declare function beanPageSlug(
  roasterName: string,
  beanName: string,
  docSlugs?: readonly string[],
): string;
export declare function beanPagePath(slug: string): string;
export declare function beanPageSlugs(beans?: readonly BeanEntry[]): string[];
export declare function beanPageUrls(beans?: readonly BeanEntry[]): string[];
export declare function buildBeanPage(bean: BeanEntry): string;
/** Throws on a slug collision rather than letting one page overwrite another. */
export declare function buildBeanPages(
  beans?: readonly BeanEntry[],
  index?: readonly IndexEntry[],
): CorpusPage[];

/** Blob-URL base for repo paths the site does not serve. */
export declare const GITHUB_BLOB: string;
/** The off-host links llms.txt carries: the skills folder and its three skills. */
export declare const SKILLS_LINKS: readonly (readonly [
  string,
  string,
  string,
])[];
/** The command line's README on GitHub, allowed off-host like the skills. */
export declare const CLI_LINK: readonly [string, string, string];
/** Every markdown path served under /docs/ — link rewriting leaves no relative link in any of them. */
export declare const SERVED_MD: readonly string[];
/** A served doc's page path: its repository path without `.md`, `/docs/` for the index. */
export declare function docPagePath(repoPath: string): string;
export declare const SPEC_INDEX_PATH: string;
/** One served doc rendered to HTML, each heading carrying GitHub's anchor id. */
export declare function renderDoc(repoPath: string, markdown: string): string;
export declare function buildDocPage(
  repoPath: string,
  markdown: string,
): string;
export declare function buildSpecIndexPage(): string;
export interface DocPage {
  /** The page's path, which is also the directory it is written to. */
  path: string;
  /** The served doc it renders, or null for the spec index. */
  source: string | null;
  html: string;
}
export declare function buildDocPages(
  read?: (path: string) => string,
): DocPage[];
export declare function docPageUrls(): string[];
/** Every anchor a markdown document defines, by GitHub's slug rule. */
export declare function anchorsOf(markdown: string): Set<string>;
/** Clears `<publicDir>/docs/` and copies every served doc into it. */
export declare function writeServedMarkdown(publicDir: string): void;
export declare function rewriteDocLinks(
  markdown: string,
  docPath: string,
): string;

/** Every corpus document whole, in catalog order, for `/embed/`'s picker. */
export declare function buildEmbedDocuments(
  corpus?: readonly CorpusDoc[],
): { slug: string; payload: string }[];

/** The newest dated section of the gear changelog, rendered for the /registries/ page. */
export declare function newestGearChanges(markdown: string): {
  date: string;
  html: string;
};

export interface CorpusDocumentIndex {
  $comment: string;
  documents: {
    slug: string;
    url: string;
    title: string;
    source_label: string;
    transcribed: string;
  }[];
}
/** `/recipes/index.json`: where each corpus document is served, in catalog order. */
export declare function corpusDocumentIndex(): CorpusDocumentIndex;
/** Copies each corpus document to `<publicDir>/recipes/` and writes the index beside them. */
export declare function writeServedCorpus(publicDir: string): number;
export declare const corpusDocumentPath: (slug: string) => string;
