import type { MetadataRoute } from "next";
import { buildWebAppManifest } from "@/lib/pwa/web-app-manifest";

/**
 * The install manifest at `/manifest.webmanifest`.
 *
 * English, the default locale. `buildWebAppManifest("fr")` is the French
 * document; the home-screen file is the unprefixed URL Chrome looks up.
 */
export default function manifest(): MetadataRoute.Manifest {
  const built = buildWebAppManifest("en");
  if ("kind" in built) {
    throw new Error("English is a shipped install locale");
  }
  return {
    ...built,
    icons: built.icons.map((icon) => ({ ...icon })),
    shortcuts: built.shortcuts.map((shortcut) => ({ ...shortcut })),
  };
}
