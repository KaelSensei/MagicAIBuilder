/**
 * I-40 slice 1: an installable web app manifest, with no service worker.
 *
 * The manifests are built from the real `metadata.manifest` catalogue
 * entries, so a renamed key or a lost translation fails here.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import enMetadata from "@/messages/en/metadata.json";
import frMetadata from "@/messages/fr/metadata.json";
import { colourAt, readPng, translucentPixelCount, type Png } from "@/test/png";
import { buildWebAppManifest } from "./web-app-manifest";

function pngSize(relativePath: string): { readonly width: number; readonly height: number } {
  const bytes = readFileSync(join(process.cwd(), relativePath));
  expect(bytes.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
}

describe("install manifest", () => {
  it("meets the install list in English, with Lumen colours and no service worker", () => {
    const manifest = buildWebAppManifest("en", enMetadata.manifest);

    expect(manifest.name).toBe("MagicAIBuilder");
    expect(manifest.display).toBe("standalone");
    expect(manifest.scope).toBe("/");
    expect(manifest.start_url).toBe("/");
    expect(manifest.id).toBe("/");
    expect(manifest.theme_color).toBe("#7c3aed");
    expect(manifest.background_color).toBe("#1b1628");
    expect(manifest).not.toHaveProperty("serviceworker");
    expect(manifest.shortcuts?.map((shortcut) => shortcut.url)).toEqual([
      "/decks",
      "/decks",
      "/collection",
    ]);
    expect(manifest.shortcuts?.map((shortcut) => shortcut.name)).toEqual([
      "Deck library",
      "New deck",
      "Collection",
    ]);
  });

  it("names the shortcuts in French and opens the French home", () => {
    const manifest = buildWebAppManifest("fr", frMetadata.manifest);

    expect(manifest.lang).toBe("fr");
    expect(manifest.description).toBe(
      "Construisez des decks Commander, avec un bracket que vous pouvez vérifier."
    );
    expect(manifest.start_url).toBe("/fr");
    expect(manifest.shortcuts?.map((shortcut) => shortcut.name)).toEqual([
      "Bibliothèque de decks",
      "Nouveau deck",
      "Collection",
    ]);
    expect(manifest.shortcuts?.map((shortcut) => shortcut.url)).toEqual([
      "/fr/decks",
      "/fr/decks",
      "/fr/collection",
    ]);
  });

  /**
   * Text a person sees lives in the message catalogues (ADR 0008), so the
   * builder writes whatever copy it is handed and owns only the addresses.
   */
  it("takes its name, description and shortcut labels from the copy it is given", () => {
    const manifest = buildWebAppManifest("fr", {
      name: "Test name",
      shortName: "Test",
      description: "Test description",
      shortcuts: {
        library: "Test library",
        newDeck: "Test new deck",
        collection: "Test collection",
      },
    });

    expect(manifest).toMatchObject({
      name: "Test name",
      short_name: "Test",
      description: "Test description",
      lang: "fr",
      start_url: "/fr",
      shortcuts: [
        { name: "Test library", url: "/fr/decks" },
        { name: "Test new deck", url: "/fr/decks" },
        { name: "Test collection", url: "/fr/collection" },
      ],
    });
  });
});

describe("install icons", () => {
  it("ships PNG icons at the sizes Chrome and Apple ask for", () => {
    expect(pngSize("public/icons/icon-192.png")).toEqual({ width: 192, height: 192 });
    expect(pngSize("public/icons/icon-512.png")).toEqual({ width: 512, height: 512 });
    expect(pngSize("public/icons/icon-512-maskable.png")).toEqual({
      width: 512,
      height: 512,
    });
    expect(pngSize("public/icons/apple-touch-icon.png")).toEqual({
      width: 180,
      height: 180,
    });
  });

  /**
   * A launcher crops a maskable icon to its own shape: a circle, a squircle,
   * a rounded square. Only the central circle, 80% of the icon wide, is sure
   * to survive (https://www.w3.org/TR/appmanifest/#icon-masks, read
   * 2026-11-29); anything the mask shows outside it must still be the icon.
   */
  it("fills the maskable icon edge to edge, so no launcher mask shows a hole", () => {
    const icon = readPng("public/icons/icon-512-maskable.png");

    expect({ width: icon.width, height: icon.height }).toEqual({
      width: 512,
      height: 512,
    });
    expect(translucentPixelCount(icon)).toBe(0);
    expect(pixelsOffAccentOutsideSafeZone(icon)).toBe(0);
  });

  /** iOS paints any transparent pixel of a home-screen icon black. */
  it("fills the Apple touch icon edge to edge, so iOS paints no black corner", () => {
    const icon = readPng("public/icons/apple-touch-icon.png");

    expect({ width: icon.width, height: icon.height }).toEqual({
      width: 180,
      height: 180,
    });
    expect(translucentPixelCount(icon)).toBe(0);
    expect(colourAt(icon, 0, 0)).toBe("#7c3aed");
  });
});

/**
 * Counts the pixels outside the maskable safe zone that are not the accent
 * colour: a mask may show any of them, so each must be the icon's background.
 *
 * @param icon A decoded square icon.
 * @returns How many pixels outside the central 80% circle are another colour.
 */
function pixelsOffAccentOutsideSafeZone(icon: Png): number {
  const centre = icon.width / 2;
  const safeRadius = icon.width * 0.4;
  let count = 0;
  for (let y = 0; y < icon.height; y++) {
    for (let x = 0; x < icon.width; x++) {
      const outside =
        Math.hypot(x + 0.5 - centre, y + 0.5 - centre) > safeRadius;
      if (outside && colourAt(icon, x, y) !== "#7c3aed") count++;
    }
  }
  return count;
}
