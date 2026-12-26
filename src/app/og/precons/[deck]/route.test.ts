// @vitest-environment node
/**
 * The link images of the precon pages, on the published catalogue.
 * `next-intl/server` is replaced because outside a request it throws; the
 * stand-in reads the real catalogs.
 */
import { createFormatter } from "next-intl";
import { describe, expect, it, vi } from "vitest";
import {
  preconImagePath,
  preconImageVersion,
  preconLineImagePath,
} from "@/lib/precon/precon-path";
import { PUBLISHED_PRECONS } from "@/lib/precon/published-precons";
import { getTranslations } from "@/test/server-intl";

const { mockGetTranslations, mockGetFormatter } = vi.hoisted(() => ({
  mockGetTranslations: vi.fn(),
  mockGetFormatter: vi.fn(),
}));

vi.mock(import("next-intl/server"), () => ({
  getTranslations: mockGetTranslations,
  getFormatter: mockGetFormatter,
}));

import { GET as getLineImage } from "@/app/og/precons/lines/[line]/route";
import { GET as getDeckImage } from "./route";

mockGetTranslations.mockImplementation(getTranslations);
mockGetFormatter.mockImplementation(
  async ({ locale }: { readonly locale: string }) => createFormatter({ locale })
);

/** A long cache is only given to an image of its own, never to the site's. */
const KEPT = "public, max-age=604800, s-maxage=604800";

async function read(response: Response) {
  return {
    type: response.headers.get("content-type"),
    cache: response.headers.get("cache-control"),
    bytes: Buffer.from(await response.arrayBuffer()).toString("base64"),
  };
}

async function deckImage(deck: string, path = `/og/precons/${deck}`) {
  const request = new Request(`https://example.test${path}`);
  return read(
    await getDeckImage(request, { params: Promise.resolve({ deck }) })
  );
}

async function lineImage(line: string, path = `/og/precons/lines/${line}`) {
  const request = new Request(`https://example.test${path}`);
  return read(
    await getLineImage(request, { params: Promise.resolve({ line }) })
  );
}

describe("GET /og/precons/[deck]", () => {
  it("draws an image of its own for each published precon, kept at the address its page gives", async () => {
    const images = await Promise.all(
      PUBLISHED_PRECONS.map((precon) =>
        deckImage(precon.id, preconImagePath(precon))
      )
    );

    expect(images.map(({ cache }) => cache)).toEqual(images.map(() => KEPT));
    expect(new Set(images.map(({ bytes }) => bytes)).size).toBe(images.length);
  });

  it("answers an unknown precon with the site's own image, the same for each", async () => {
    const unknown = await deckImage("no-such-deck");

    expect(unknown.type).toBe("image/png");
    expect(unknown.cache).not.toBe(KEPT);
    expect(unknown).toEqual(await deckImage("another"));
  });
});

describe("GET /og/precons/lines/[line]", () => {
  it("draws the line's image, kept at the address its page gives", async () => {
    const path = preconLineImagePath("fdc", PUBLISHED_PRECONS);
    expect(preconImageVersion(PUBLISHED_PRECONS)).toBe("1.1.1.1.1");

    const line = await lineImage("fdc", path);

    expect(line.cache).toBe(KEPT);
    expect(line.bytes).not.toBe((await lineImage("xyz")).bytes);
  });

  it("answers an unknown line with the site's own image", async () => {
    expect(await lineImage("no-such-line")).toEqual(
      await deckImage("no-such-deck")
    );
  });
});
