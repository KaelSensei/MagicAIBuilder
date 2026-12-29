/**
 * The address of a deck's page on one of its builds (I-55 9.2, 9.3).
 *
 * Deck building, pure. The public page, the share page, their table views and the credit of a fork
 * all name a build the same way.
 *
 * @module deck/builds/build-path
 */

/**
 * @param path - the page's path, without a query
 * @param slug - the build's address; null or absent for the main build, whose page is the plain one
 */
export const pathOnBuild = (
  path: string,
  slug: string | null | undefined
): string => (slug ? `${path}?build=${encodeURIComponent(slug)}` : path);
