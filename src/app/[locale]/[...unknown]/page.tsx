/**
 * Every address under a served locale that no other page answers.
 *
 * It only says "not found". Next.js shows `[locale]/not-found.tsx`, with the
 * header, the player's language and theme, when a page of `[locale]` says so;
 * an address that matches no page at all gets the root `not-found.tsx`, which
 * has none of them. The answer keeps HTTP status 404.
 *
 * It opens nothing to a signed-out visitor: the middleware sends an address
 * that `public-paths.ts` does not list to sign-in before it reaches a page.
 */
import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { servedLocaleFor } from "@/lib/seo/alternates";

/**
 * Rendered per request: a static route would keep one page in the cache for
 * every wrong address anyone ever typed.
 */
export const dynamic = "force-dynamic";

interface Params {
  readonly params: Promise<{ locale: string }>;
}

export default async function UnknownPage({ params }: Params): Promise<never> {
  const { locale } = await params;
  // Next.js renders this page beside a layout that may refuse the locale
  // (`/embed/anything` has `embed` as its locale); the texts need one anyway.
  setRequestLocale(servedLocaleFor(locale));
  notFound();
}
