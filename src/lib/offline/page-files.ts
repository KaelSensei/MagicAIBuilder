/**
 * Collects the offline page and every file it needs to open with no
 * connection (I-19 slice 3): its scripts, styles and fonts.
 *
 * The page names them all: Next.js writes each script and stylesheet into the
 * HTML, as a tag or in the data it hydrates from, and the stylesheets name the
 * fonts. The page and its files come from one release and are kept together,
 * so a later release cannot leave a saved page without the scripts it asks
 * for. If one file is missing, the whole collection fails and nothing is saved.
 *
 * @module offline/page-files
 */
import type { OfflineFile } from "./copy-store";

/**
 * A built file's address, in a tag (`/_next/static/chunks/a.js`) or in the
 * page's data (`static/chunks/a.js`), up to a quote, a bracket or a query.
 */
const STATIC_FILE =
  /(?:\/_next\/)?static\/(?:chunks|css|media)\/[^"'\\\s?)<>]+/g;

/** The content type of the page itself, which no other file may have. */
const HTML = "text/html";

/** Fetches a path of this site. */
export type FetchPath = (path: string) => Promise<Response>;

/**
 * The built files a text names, each once, in order.
 *
 * @param text - the page's HTML or a stylesheet
 */
export function staticFilesNamedIn(text: string): readonly string[] {
  const names = text.match(STATIC_FILE) ?? [];
  return [
    ...new Set(
      names.map((name) => (name.startsWith("/") ? name : `/_next/${name}`))
    ),
  ];
}

/**
 * Fetches one file and refuses anything but that file: an error, an answer
 * from another address, or a page where a script should be, as a shop's
 * sign-in page answers.
 */
async function fetchFile(
  path: string,
  { fetchPath, isPage }: { fetchPath: FetchPath; isPage: boolean }
): Promise<OfflineFile> {
  const response = await fetchPath(path);
  const type = response.headers.get("content-type") ?? HTML;
  const isExpected =
    type.startsWith(HTML) === isPage && (isPage || type !== HTML);
  if (!response.ok || response.redirected || !isExpected) {
    throw new Error(`The offline page's file was not served: ${path}`);
  }
  return { path, response };
}

/**
 * Collects the page and its files.
 *
 * @param page - the page's address on this site
 * @param fetchPath - fetches from this site
 * @returns the files with their responses unread, the page last, so that a
 *   page is never stored without its files
 * @throws when any of them is not served as expected
 */
export async function fetchPageFiles(
  page: string,
  fetchPath: FetchPath
): Promise<readonly OfflineFile[]> {
  const fetchAll = (paths: readonly string[]) =>
    Promise.all(
      paths.map((path) => fetchFile(path, { fetchPath, isPage: false }))
    );
  const html = await fetchFile(page, { fetchPath, isPage: true });
  const named = staticFilesNamedIn(await html.response.clone().text());
  const files = await fetchAll(named);

  const styles = await Promise.all(
    files
      .filter(({ path }) => path.endsWith(".css"))
      .map(({ response }) => response.clone().text())
  );
  const known = new Set(named);
  const fonts = [...new Set(styles.flatMap(staticFilesNamedIn))].filter(
    (path) => !known.has(path)
  );
  return [...files, ...(await fetchAll(fonts)), html];
}
