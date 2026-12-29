/**
 * `/wishlist/[token]`: the gift page of a wanted list, for anyone who holds its link (I-56 slice 3).
 *
 * Collection context. No account is needed and no session is read. Its metadata is fixed text: it
 * never says whether the link opens something. There is no `loading.tsx`, so that a link that opens
 * nothing answers with the status 404 and not with a page already begun.
 *
 * @module app/wishlist/[token]
 */
import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import {
  GiftPageBusy,
  GiftPageView,
} from "@/components/collection/wanted/gifts/GiftPageView";
import { visitGiftPage } from "@/lib/collection/wanted/gifts/gifts.server";
import { fixedPageMetadata } from "@/lib/seo/page-metadata";

interface PageProps {
  readonly params: Promise<{
    readonly locale: string;
    readonly token: string;
  }>;
  readonly searchParams: Promise<{
    readonly page?: string | readonly string[];
  }>;
}

/** The link is the only credential, so no search engine keeps the page. */
export const generateMetadata: (props: PageProps) => Promise<Metadata> =
  fixedPageMetadata("giftPage", {
    robots: { index: false, follow: false, noarchive: true },
  });

export default async function WishlistPage({
  params,
  searchParams,
}: PageProps) {
  const { token } = await params;
  const visit = await visitGiftPage({
    token,
    page: (await searchParams).page,
    headers: await headers(),
  });
  switch (visit.kind) {
    case "open":
      return <GiftPageView token={token} page={visit.page} />;
    case "busy":
      return <GiftPageBusy />;
    case "none":
      return notFound();
    default: {
      const unhandled: never = visit;
      return unhandled;
    }
  }
}
