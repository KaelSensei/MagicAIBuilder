// @vitest-environment node
/**
 * How long a link image drawn from versioned data may be kept.
 * `next-intl/server` is replaced because outside a request it throws; the
 * stand-in reads the real catalogs.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { getTranslations } from "@/test/server-intl";

const { mockGetTranslations } = vi.hoisted(() => ({
  mockGetTranslations: vi.fn(),
}));

vi.mock(import("next-intl/server"), () => ({
  getTranslations: mockGetTranslations,
}));

import { SocialImage } from "./SocialImage";
import { versionedImageResponse } from "./versioned-image-response";

mockGetTranslations.mockImplementation(getTranslations);

const KEPT = "public, max-age=604800, s-maxage=604800";
const BRIEF = "public, max-age=60, s-maxage=60";
const ROUTE = "GET /og/test";

const IMAGE = <SocialImage name="Keen" colorIdentity={["U"]} details={[]} />;

/** Stands for a text whose font the renderer refuses while it draws. */
function Undrawable(): never {
  throw new Error("Unsupported font");
}

async function respond(image: typeof IMAGE | null, query = "?v=2") {
  const response = await versionedImageResponse({
    image,
    version: "2",
    request: new Request(`https://example.test/og/test${query}`),
    route: ROUTE,
  });
  return {
    status: response.status,
    type: response.headers.get("content-type"),
    cache: response.headers.get("cache-control"),
    bytes: Buffer.from(await response.arrayBuffer()).toString("base64"),
  };
}

afterEach(() => {
  vi.restoreAllMocks();
  mockGetTranslations.mockImplementation(getTranslations);
});

describe("versionedImageResponse", () => {
  it("keeps the image a week at the address of its version", async () => {
    expect(await respond(IMAGE)).toMatchObject({
      status: 200,
      type: "image/png",
      cache: KEPT,
    });
  });

  it.each(["", "?v=1", "?v=3", "?title=Free%20cards"])(
    "draws the same image, kept a minute, at an address that names another version: %j",
    async (query) => {
      const current = await respond(IMAGE);

      expect(await respond(IMAGE, query)).toEqual({ ...current, cache: BRIEF });
    }
  );

  it("answers with the site's own image, kept a minute, when there is nothing to show", async () => {
    const nothing = await respond(null);

    expect(nothing).toMatchObject({
      status: 200,
      type: "image/png",
      cache: BRIEF,
    });
    expect(nothing.bytes).not.toBe((await respond(IMAGE)).bytes);
  });

  it("answers with the site's own image, kept a minute, when the drawing fails", async () => {
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});

    expect(await respond(<Undrawable />)).toEqual(await respond(null));
    expect(logged).toHaveBeenCalled();
  });
});
