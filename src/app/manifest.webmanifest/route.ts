/**
 * The English install manifest, at `/manifest.webmanifest` (I-40 slice 1).
 * English pages link it; other served locales link
 * `/{locale}/manifest.webmanifest` (`[locale]/manifest.webmanifest/route.ts`).
 *
 * A route handler, not Next's file-based `app/manifest.ts`: Next links a
 * file-based manifest from every page, over the link the `[locale]` layout
 * chose, so French pages linked this English manifest. A route is linked only
 * by the pages whose layout names it.
 */
import { routing } from "@/i18n/routing";
import { webAppManifestResponse } from "@/lib/pwa/localized-web-app-manifest";

/** Rendered once at build and cached: the text changes only with a deploy. */
export const dynamic = "force-static";

/**
 * Serve the English manifest.
 *
 * @returns the manifest as `application/manifest+json`
 */
export function GET(): Promise<Response> {
  return webAppManifestResponse(routing.defaultLocale);
}
