/**
 * `/wishlist/manage`: what somebody reserved on the gift pages of others (I-56 slice 4).
 *
 * Collection context. The private link's key stands after the `#`, which no browser sends: the server
 * serves the same page to everybody, and the browser asks for the reservations itself.
 *
 * @module app/wishlist/manage
 */
import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { ReportProblemLine } from "@/components/bug-report/ReportProblemLine";
import { GiftFrame } from "@/components/collection/wanted/gifts/GiftFrame";
import { ManageReservations } from "@/components/collection/wanted/gifts/reservations/ManageReservations";
import {
  fixedPageMetadata,
  type LocaleMetadataProps,
} from "@/lib/seo/page-metadata";

export const generateMetadata: (
  props: LocaleMetadataProps
) => Promise<Metadata> = fixedPageMetadata("giftReservations", {
  robots: { index: false, follow: false, noarchive: true },
});

function ManagePageView() {
  const t = useTranslations("collection.giftPage.manage");
  return (
    <GiftFrame status={t("status")} title={t("title")}>
      <p className="max-w-prose">{t("intro")}</p>
      <ManageReservations />
      <footer className="flex flex-col items-center border-t border-[var(--line)] pt-6">
        <ReportProblemLine />
      </footer>
    </GiftFrame>
  );
}

export default async function ManageReservationsPage({
  params,
}: LocaleMetadataProps) {
  setRequestLocale((await params).locale);
  return <ManagePageView />;
}
