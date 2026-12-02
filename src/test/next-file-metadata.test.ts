/**
 * The positive control for the file-based manifest discovery that the layout
 * test relies on: on a throwaway app folder, Next's discovery finds a
 * `manifest.ts`, and finds nothing without one, nor in a route folder named
 * `manifest.webmanifest`.
 */
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { fileBasedManifestLinkIn } from "./next-file-metadata";

describe("fileBasedManifestLinkIn", () => {
  let appDir = "";

  beforeEach(async () => {
    appDir = await mkdtemp(join(tmpdir(), "next-app-"));
  });

  afterEach(async () => {
    await rm(appDir, { recursive: true, force: true });
  });

  it("finds the manifest file Next links from every page", async () => {
    await writeFile(
      join(appDir, "manifest.ts"),
      "export default function manifest() {\n  return {};\n}\n"
    );

    await expect(fileBasedManifestLinkIn(appDir)).resolves.toBe(
      "/manifest.webmanifest"
    );
  });

  it("finds none in an app folder without a manifest file", async () => {
    await expect(fileBasedManifestLinkIn(appDir)).resolves.toBeUndefined();
  });

  it("does not count a route folder named manifest.webmanifest", async () => {
    await mkdir(join(appDir, "manifest.webmanifest"));
    await writeFile(join(appDir, "manifest.webmanifest", "route.ts"), "");

    await expect(fileBasedManifestLinkIn(appDir)).resolves.toBeUndefined();
  });
});
