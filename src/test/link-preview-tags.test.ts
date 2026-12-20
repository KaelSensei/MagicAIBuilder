/**
 * Pins the two behaviours of Next's metadata merge that the page tests rely on.
 * A Next upgrade that changed either fails here first, by name.
 */
import { expect, it } from "vitest";
import { linkPreviewTags, TEST_ORIGIN } from "./link-preview-tags";

it("serves the layout's preview for a page that declares none", async () => {
  const tags = new Map(await linkPreviewTags({ title: "Not found" }));

  expect(tags.get("og:title")).toBe("Site title");
  expect(tags.get("og:image")).toBe(`${TEST_ORIGIN}/site.png`);
});

it("replaces the layout's whole Open Graph object with the page's, so its type and image are lost", async () => {
  const tags = new Map(
    await linkPreviewTags({ openGraph: { title: "Superfriends" } })
  );

  expect(tags.get("og:title")).toBe("Superfriends");
  expect(tags.has("og:type")).toBe(false);
  expect(tags.has("og:image")).toBe(false);
});
