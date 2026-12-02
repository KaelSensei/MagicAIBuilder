/**
 * The per-locale install manifest route (I-40 slice 1).
 *
 * What it serves to a served locale is tested by following the layout's
 * `manifest` link, in `src/app/[locale]/layout.test.tsx`. Here: which
 * locales the build serves, and what the handler refuses.
 */
import { describe, expect, it } from "vitest";
import { dynamicParams, generateStaticParams, GET } from "./route";

/**
 * A route handler does not inherit the `[locale]` layout's
 * `generateStaticParams`. Without its own, `/fr/manifest.webmanifest` was
 * rendered on its first request, and any `/<anything>/manifest.webmanifest`
 * ran the handler, whose 404 was then cached (review of the #2004 fixes).
 */
describe("the locales the build serves", () => {
  it("pre-renders the manifest of English and French, the served locales", () => {
    expect(generateStaticParams()).toEqual([
      { locale: "en" },
      { locale: "fr" },
    ]);
  });

  it("leaves any other locale to Next's own 404, without running the handler", () => {
    expect(dynamicParams).toBe(false);
  });
});

describe("GET /{locale}/manifest.webmanifest", () => {
  it.each(["de", "en-US", "manifest"])(
    "refuses %s, a locale the product does not ship, with a 404",
    async (locale) => {
      const response = await GET(
        new Request(`http://localhost/${locale}/manifest.webmanifest`),
        { params: Promise.resolve({ locale }) }
      );

      expect(response.status).toBe(404);
    }
  );
});
