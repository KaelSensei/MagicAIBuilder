/**
 * The address of one precon's page (I-17 slice 2), shared by its links, its
 * canonical address and the sitemap.
 *
 * @module precon/precon-path
 */

/** @returns the page's path, without its locale */
export function preconPath(id: string): string {
  return `/precons/${encodeURIComponent(id)}`;
}
