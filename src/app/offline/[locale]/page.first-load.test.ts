/**
 * What the offline page loads (I-19 slice 3). Its files are saved from its
 * HTML, so a part it loaded on demand would be missing without a connection.
 */
import { describe, expect, it, vi } from "vitest";
import { SUPPORTED_LOCALES } from "@/i18n/routing";
import { offlinePagePath } from "@/lib/offline/cache-policy";
import { dynamicTargetsOf, staticGraphOf } from "@/test/first-load-graph";

// Only the bundler can load a font.
vi.mock(import("next/font/local"), () => ({
  default: () => ({ variable: "", className: "", style: { fontFamily: "" } }),
}));

const PAGE = "src/app/offline/[locale]/page.tsx";
const LAYOUT = "src/app/offline/[locale]/layout.tsx";

describe("the offline page", () => {
  it("loads all its code at once, so the saved copy is complete", () => {
    const code = staticGraphOf(PAGE);

    expect(code.has("src/components/offline/OfflineReader.tsx")).toBe(true);
    expect([...dynamicTargetsOf(code)]).toEqual([]);
  });

  it("carries neither the session, the builder nor the parts that save a deck", () => {
    const code = [
      ...staticGraphOf(PAGE).keys(),
      ...staticGraphOf(LAYOUT).keys(),
    ];

    expect(
      code.filter((file) =>
        /src\/app\/\[locale\]|lib\/deck\/store\.ts|lib\/offline\/(?:save-deck|browser-device|start-worker)/.test(
          file
        )
      )
    ).toEqual([]);
  });

  it("is built for the address of each served language", async () => {
    const { generateStaticParams } = await import("./layout");

    expect(
      generateStaticParams().map(({ locale }) => offlinePagePath(locale))
    ).toEqual(SUPPORTED_LOCALES.map(offlinePagePath));
  });
});
