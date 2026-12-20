/**
 * Finds code that builds a Scryfall card image in a size Scryfall retires on
 * 2027-01-01 (I-05, docs/product/specs/i05-production-safety.md).
 *
 * A size is an ordinary word ("small", "large"), so it counts only where the
 * text around it asks Scryfall for an image: after the image host, in the
 * host's path scheme, or as the `version` of an API image request.
 *
 * Limits, since it reads text and runs nothing:
 * - a size that reaches the URL through a variable is not seen. The app's own
 *   builder takes an `ImageSize`, which has no retired value, so the compiler
 *   refuses it there;
 * - an API image request that names no `version` is not seen;
 * - a comment that spells a retired URL is reported, the safe direction, like
 *   the other guards that read `shipped-sources.ts`.
 *
 * @module test/retired-image-sizes
 */

/**
 * The image versions that stop on 2027-01-01: four JPEGs, and the PNG, which
 * can no longer be hotlinked. `normal` is not one of them: that JPEG stays,
 * renamed `jpeg` in the API.
 * https://scryfall.com/blog/new-webp-images-jpeg-deprecations-237, as the
 * I-05 spec quotes it.
 */
export const RETIRED_IMAGE_SIZES = [
  "small",
  "large",
  "png",
  "border_crop",
  "art_crop",
] as const;

/** A retired size found in a source file, with its 1-based line. */
export interface RetiredImageSize {
  readonly size: string;
  readonly line: number;
}

/** What surrounds a size that is asked of Scryfall: the text up to it, and after it. */
interface RequestContext {
  readonly before: RegExp;
  readonly after?: RegExp;
}

/** A retired size as a whole word, so `small-print` and `thumbnail_large` are not one. */
const RETIRED_SIZE_WORD = new RegExp(
  String.raw`(?<![\w-])(?:${RETIRED_IMAGE_SIZES.join("|")})(?![\w-])`,
  "g"
);

/** Characters read on each side of a size: more than a URL or a parameter list takes. */
const CONTEXT_LENGTH = 300;

const REQUEST_CONTEXTS: readonly RequestContext[] = [
  // The image host, written out or by its constant, then the size: in one
  // string, in a template, or joined with `+`.
  {
    before: /(?:cards\.scryfall\.io|SCRYFALL_IMAGE_HOST)["'`}\s+]*\/$/,
  },
  // The host's path scheme, `/{version}/{front|back}/{a}/{b}/{id}`, behind a
  // host under another name.
  {
    before: /\/$/,
    after: /^\/(?:front|back|\$\{[^}]+\})(?:\/[^/\s"'`]+){3}/,
  },
  // `?format=image&version={version}` on the API's card routes.
  { before: /[?&"'`]version=$/ },
  { before: /\.(?:set|append)\(\s*["']version["'],\s*["']$/ },
  // The same parameters as an object, in either order.
  {
    before: /\bformat["']?:\s*["']image["'][^{}]*\bversion["']?:\s*["']$/,
  },
  {
    before: /\bversion["']?:\s*["']$/,
    after: /^["'][^{}]*\bformat["']?:\s*["']image["']/,
  },
];

/** Lists the retired sizes that `source` asks Scryfall for, in source order. */
export function findRetiredImageSizes(
  source: string
): readonly RetiredImageSize[] {
  return [...source.matchAll(RETIRED_SIZE_WORD)]
    .filter((match) => isImageRequest(source, match.index, match[0].length))
    .map((match) => ({
      size: match[0],
      line: source.slice(0, match.index).split("\n").length,
    }));
}

/** True when the word at `start` is the size of a Scryfall image request. */
function isImageRequest(
  source: string,
  start: number,
  length: number
): boolean {
  const end = start + length;
  const textBefore = source.slice(Math.max(0, start - CONTEXT_LENGTH), start);
  const textAfter = source.slice(end, end + CONTEXT_LENGTH);
  return REQUEST_CONTEXTS.some(
    ({ before, after }) =>
      before.test(textBefore) && (after === undefined || after.test(textAfter))
  );
}
