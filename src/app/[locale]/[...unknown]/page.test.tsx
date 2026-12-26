/**
 * An address no page answers. Next.js looks for a `not-found.tsx` inside
 * `[locale]` only once a page there has said "not found"; without one, a
 * mistyped address got the root 404: English, always dark, without the header.
 */
import { beforeEach, expect, it, vi } from "vitest";

const { setRequestLocale } = vi.hoisted(() => ({ setRequestLocale: vi.fn() }));
vi.mock(import("next-intl/server"), () => ({ setRequestLocale }));

import UnknownPage from "./page";

beforeEach(() => {
  setRequestLocale.mockClear();
});

it.each([
  { segment: "en", texts: "en" },
  { segment: "fr", texts: "fr" },
  // `/embed/anything` skips the middleware, so `embed` arrives as the locale.
  { segment: "embed", texts: "en" },
])(
  "says not found under /$segment, with its texts in $texts",
  async ({ segment, texts }) => {
    await expect(
      UnknownPage({ params: Promise.resolve({ locale: segment }) })
    ).rejects.toMatchObject({ digest: "NEXT_HTTP_ERROR_FALLBACK;404" });

    expect(setRequestLocale).toHaveBeenCalledWith(texts);
  }
);
