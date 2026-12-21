// @vitest-environment node
/**
 * No shipped code asks Scryfall for an image size that stops on 2027-01-01
 * (I-05, docs/product/specs/i05-production-safety.md).
 *
 * The tables pin the detector of `retired-image-sizes.ts` on planted lines.
 * The last block runs it over the files under `src/` and lists
 * `file:line: size` for each retired size.
 */
import { describe, expect, it } from "vitest";
import { normalizeScryfallImageUrl } from "@/lib/scryfall/images";
import {
  findRetiredImageSizes,
  RETIRED_IMAGE_SIZES,
} from "./retired-image-sizes";
import { readShippedSources, type ShippedSource } from "./shipped-sources";

/** Sol Ring's printing id, in the path scheme of Scryfall's image host. */
const SOL_RING_PATH = "front/f/c/fc817e07-c1f3-469f-9cf7-0945dea7400f";

/** The sizes the detector reports in `source`, in order. */
function sizesIn(source: string): readonly string[] {
  return findRetiredImageSizes(source).map(({ size }) => size);
}

describe("findRetiredImageSizes", () => {
  it.each(RETIRED_IMAGE_SIZES)(
    "reports a card image URL in the retired size %s, and not the WebP URL the app shows instead",
    (size) => {
      const extension = size === "png" ? "png" : "jpg";
      const retired = `https://cards.scryfall.io/${size}/${SOL_RING_PATH}.${extension}`;

      expect(sizesIn(`const url = "${retired}";`)).toEqual([size]);
      expect(
        sizesIn(`const url = "${normalizeScryfallImageUrl(retired)}";`)
      ).toEqual([]);
    }
  );

  it.each([
    [
      "a template on the host constant",
      "`https://${SCRYFALL_IMAGE_HOST}/large/${side}/${id[0]}/${id[1]}/${id}.jpg`",
      "large",
    ],
    [
      "a concatenation on the host constant",
      '"https://" + SCRYFALL_IMAGE_HOST + "/art_crop/" + path',
      "art_crop",
    ],
    [
      "a concatenation wrapped after the host",
      '"https://cards.scryfall.io" +\n  "/small/" + path',
      "small",
    ],
    [
      "a base URL that ends with the size",
      'const BASE = "https://cards.scryfall.io/border_crop";',
      "border_crop",
    ],
    [
      "the card path on a host under another name",
      "`${CDN}/png/${face}/${a}/${b}/${id}.png`",
      "png",
    ],
    [
      "an API image request",
      "`${SCRYFALL_API}/cards/${id}?format=image&version=large`",
      "large",
    ],
    [
      "an API image request that starts with the size",
      '"?version=border_crop&format=image"',
      "border_crop",
    ],
    [
      "a parameter set on a URL",
      'url.searchParams.set("version", "small");',
      "small",
    ],
    [
      "parameters in an object",
      'new URLSearchParams({ format: "image", version: "art_crop" })',
      "art_crop",
    ],
    [
      "parameters in an object, size first",
      'new URLSearchParams({\n  version: "png",\n  format: "image",\n})',
      "png",
    ],
  ])("reports the size once in %s", (_label, source, size) => {
    expect(sizesIn(source)).toEqual([size]);
  });

  it.each([
    ["a component size", '<Button size="small" />'],
    ["a union of sizes", 'type Size = "small" | "large";'],
    ["a CSS class", 'className="text-large shadow-small"'],
    ["a local image folder", '"/images/large/front.png"'],
    ["a local PNG", '"/og-image.png"'],
    ["an object with a version and no image format", '{ version: "large" }'],
    ["a key of the stored JPEG-era image list", 'crop: ["border_crop"],'],
    ["a current WebP size", '"https://cards.scryfall.io/art/front/f/c/x.webp"'],
    [
      "the JPEG that stays, whose path is still `normal`",
      '"https://cards.scryfall.io/normal/front/f/c/x.jpg"',
    ],
    ["an API image request in a current size", '"?format=image&version=grid"'],
    [
      "a version that only starts like a retired size",
      '"?format=image&version=small-print"',
    ],
    [
      "a size chosen elsewhere",
      "`https://${SCRYFALL_IMAGE_HOST}/${size}/${side}`",
    ],
    ["a mana symbol", '"https://svgs.scryfall.io/card-symbols/W.svg"'],
  ])("leaves %s alone", (_label, source) => {
    expect(sizesIn(source)).toEqual([]);
  });

  it("gives the line of each size, in source order", () => {
    const source = [
      "const id = card.id;",
      'const api = "?format=image&version=large";',
      "",
      'const cdn = "https://cards.scryfall.io/small/front/f/c/x.jpg";',
    ].join("\n");

    expect(findRetiredImageSizes(source)).toEqual([
      { size: "large", line: 2 },
      { size: "small", line: 4 },
    ]);
  });
});

/**
 * Files that hold retired URLs on purpose, each with its reason. Test files
 * are never read (`readShippedSources`).
 *
 * The legacy mapping, `src/lib/scryfall/images.ts`, is not here: it names the
 * sizes outside a URL, so the detector does not report it. It is also where
 * the app builds its image URLs, so it must stay under the guard.
 */
const EXEMPT_FILES: ReadonlyMap<string, string> = new Map([
  [
    "src/lib/scryfall/fixtures/catalog-cards-v1.ts",
    "card answers recorded from Scryfall, with the image URLs it sent",
  ],
  [
    "src/lib/scryfall/fixtures/deck-wizard-v1.ts",
    "card answers recorded from Scryfall, with the image URLs it sent",
  ],
  [
    "src/lib/scryfall/fixtures/e2e-stand-in-v1.ts",
    "card answers the E2E stand-in replays, with the image URLs Scryfall sent",
  ],
  [
    "src/modules/combos/infrastructure/fixtures/find-my-combos-v1.ts",
    "a Commander Spellbook answer, with the Scryfall image URLs it sent",
  ],
]);

/** One `file:line: size` per retired size in a file. */
function offendersIn({ path, source }: ShippedSource): readonly string[] {
  return findRetiredImageSizes(source).map(
    ({ size, line }) => `${path}:${line}: ${size}`
  );
}

describe("the shipped code under src/", () => {
  const sources = readShippedSources();

  it("never asks Scryfall for a retired image size", () => {
    const guarded = sources.filter(({ path }) => !EXEMPT_FILES.has(path));

    expect(guarded.map(({ path }) => path)).toContain(
      "src/lib/scryfall/images.ts"
    );
    expect(guarded.flatMap(offendersIn)).toEqual([]);
  });

  it("exempts only files that still hold a retired URL", () => {
    const stillNeeded = sources
      .filter((file) => EXEMPT_FILES.has(file.path))
      .filter((file) => offendersIn(file).length > 0)
      .map(({ path }) => path);

    expect(stillNeeded).toEqual([...EXEMPT_FILES.keys()]);
  });
});
