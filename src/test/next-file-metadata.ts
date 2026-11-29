/**
 * Next's own file-based metadata discovery, run on the real `src/app` tree,
 * for tests that must see what a page links after Next adds its file-based
 * metadata.
 *
 * A file-based manifest (`app/manifest.ts`, `.json` or `.webmanifest`) is
 * linked from every page, over the `manifest` a layout's `generateMetadata`
 * returns: `mergeStaticMetadata` writes it last
 * (`next/dist/lib/metadata/resolve-metadata.js:127-128`, Next 15.5.29). A
 * test that calls `generateMetadata` alone cannot see that, so it asks Next
 * which file-based manifest it would add. Next's merge itself cannot run
 * here: `resolve-metadata.js` requires `server-only` through Node, which the
 * Vitest alias does not reach.
 */
import { join } from "node:path";
import { createStaticMetadataFromRoute } from "next/dist/build/webpack/loaders/metadata/discover";
import { getFilesInDir } from "next/dist/lib/get-files-in-dir";

const APP_DIR = join(process.cwd(), "src", "app");

/** Next's default page extensions; `next.config.ts` does not change them. */
const PAGE_EXTENSIONS = ["tsx", "ts", "jsx", "js"];

/**
 * Finds `<filename>.<extension>` in a folder, the first extension first, as
 * `next-app-loader`'s `metadataResolver` does. Only files count: a folder
 * named `manifest.webmanifest` is a route, not a metadata file.
 *
 * @returns The file's absolute path, or `undefined` when none exists.
 */
async function metadataFile(
  dirname: string,
  filename: string,
  extensions: readonly string[]
): Promise<string | undefined> {
  const files = await getFilesInDir(dirname).catch(() => new Set<string>());
  const found = extensions
    .map((extension) => `${filename}.${extension}`)
    .find((name) => files.has(name));
  return found === undefined ? undefined : join(dirname, found);
}

/**
 * The manifest address Next would link from every page under a segment
 * folder, found by Next's own discovery.
 *
 * Next looks for a manifest file only in a root segment: the app folder and
 * its direct children (`isRootLayoutOrRootPage`,
 * `next/dist/build/webpack/loaders/next-app-loader/index.js:147`).
 *
 * @param segments The folders under `src/app`: none for the app root, or one,
 *   such as `"[locale]"`.
 * @returns The address, such as `/manifest.webmanifest`, or `undefined` when
 *   Next finds no manifest file there.
 */
export async function fileBasedManifestLink(
  ...segments: readonly [] | readonly [string]
): Promise<string | undefined> {
  const found = await createStaticMetadataFromRoute(
    join(APP_DIR, ...segments),
    {
      segment: segments.join("/"),
      metadataResolver: metadataFile,
      isRootLayoutOrRootPage: true,
      pageExtensions: PAGE_EXTENSIONS,
      basePath: "",
    }
  );
  if (found?.manifest === undefined) return undefined;
  // Next writes the address as a JSON string literal into the generated
  // loader code (`createMetadataExportsCode`).
  const link: unknown = JSON.parse(found.manifest);
  return typeof link === "string" ? link : undefined;
}
