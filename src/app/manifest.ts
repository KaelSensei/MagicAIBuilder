import type { MetadataRoute } from "next";
import { routing } from "@/i18n/routing";
import { localizedWebAppManifest } from "@/lib/pwa/localized-web-app-manifest";

/**
 * The install manifest at `/manifest.webmanifest`, in English, the default
 * locale. The other served locales have theirs at
 * `/{locale}/manifest.webmanifest` (`[locale]/manifest.webmanifest/route.ts`).
 */
export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const built = await localizedWebAppManifest(routing.defaultLocale);
  return {
    ...built,
    icons: built.icons.map((icon) => ({ ...icon })),
    shortcuts: built.shortcuts.map((shortcut) => ({ ...shortcut })),
  };
}
