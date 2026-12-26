/**
 * The addresses of the precon pages (I-17 slice 2, I-106 slice 2) and of the
 * image a link to one previews with. Shared by links, canonical addresses, the
 * sitemap and the metadata.
 *
 * @module precon/precon-path
 */

/** @returns the page's path, without its locale */
export function preconPath(id: string): string {
  return `/precons/${encodeURIComponent(id)}`;
}

/** @returns the path of a line's comparison, without its locale */
export function preconLinePath(line: string): string {
  return `/precons/lines/${encodeURIComponent(line)}`;
}

/** What names one state of an image: the versions of the lists it shows. */
type ListVersions = readonly { readonly version: number }[];

/**
 * The image's key: it changes when a list is corrected or a line gains a deck,
 * and only then, so a chat app can keep the image.
 *
 * @param lists - the lists the image shows, in the catalogue's order
 * @returns their versions, `1` for one list, `1.1.2` for three
 */
export function preconImageVersion(lists: ListVersions): string {
  return lists.map(({ version }) => version).join(".");
}

/** @returns the site-relative path of a precon's link image */
export function preconImagePath(precon: {
  readonly id: string;
  readonly version: number;
}): string {
  return `/og${preconPath(precon.id)}?v=${preconImageVersion([precon])}`;
}

/** @returns the site-relative path of a line's link image */
export function preconLineImagePath(line: string, decks: ListVersions): string {
  return `/og${preconLinePath(line)}?v=${preconImageVersion(decks)}`;
}
