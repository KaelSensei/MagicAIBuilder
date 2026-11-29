/**
 * The per-locale install manifest route (I-40 slice 1).
 *
 * What it serves to a served locale is tested by following the layout's
 * `manifest` link, in `src/app/[locale]/layout.test.tsx`. Here: what it
 * refuses.
 */
import { describe, expect, it } from "vitest";
import { GET } from "./route";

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
