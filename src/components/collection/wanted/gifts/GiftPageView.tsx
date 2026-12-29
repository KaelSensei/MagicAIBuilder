/**
 * The page a gift link opens: cards somebody would like to receive, for people who may not play (I-56
 * requirements 3.2 to 3.4).
 *
 * Collection context (ui), no state, rendered on the server. It says nothing of whose list it is.
 * Not built: reservations (slice 4), so the page asks its readers to talk to each other.
 *
 * @module components/collection/wanted/gifts/GiftPageView
 */
import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { ReportProblemLine } from "@/components/bug-report/ReportProblemLine";
import { ReportButton } from "@/components/community/ReportButton";
import { ShareTopBar } from "@/components/layout/ShareTopBar";
import { ButtonLink } from "@/components/ui/ButtonLink";
import type { GiftPage } from "@/lib/collection/wanted/gifts/gift-page";
import { GiftCard } from "./GiftCard";

/** The cards on screen as a phone opens the page. */
const FIRST_ON_SCREEN = 2;

interface GiftPageViewProps {
  /** The link's token, which its other parts and a report are named by. */
  readonly token: string;
  readonly page: GiftPage;
}

/** The page's frame: the way home, its one title and what follows. */
function Frame({
  title,
  children,
}: {
  readonly title: string;
  readonly children: ReactNode;
}) {
  const t = useTranslations("collection.giftPage");
  return (
    <div className="flex min-h-dvh flex-col bg-[var(--background)]">
      <ShareTopBar status={t("status")} />
      <main
        id="main-content"
        className="mx-auto w-full max-w-3xl flex-1 space-y-8 px-4 py-8 text-sm text-[var(--text-secondary)] md:px-6 md:py-10"
      >
        <h1 className="text-[28px] leading-9 font-semibold tracking-tight text-[var(--text-primary)]">
          {title}
        </h1>
        {children}
      </main>
    </div>
  );
}

/** The ways to the parts before and after; nothing on a list of one part. */
function Pages({ token, page }: GiftPageViewProps) {
  const t = useTranslations("collection.giftPage");
  if (page.pageCount === 1) return null;
  const linkTo = (part: number, label: string) => (
    // Not fetched ahead: each part is a read of the database, counted as a visit.
    <ButtonLink
      href={`/wishlist/${token}?page=${part}`}
      variant="secondary"
      prefetch={false}
    >
      {label}
    </ButtonLink>
  );
  return (
    <nav
      aria-label={t("pages")}
      className="flex flex-wrap items-center justify-center gap-3"
    >
      {page.page > 1 && linkTo(page.page - 1, t("previous"))}
      <p>{t("pageOf", { page: page.page, count: page.pageCount })}</p>
      {page.page < page.pageCount && linkTo(page.page + 1, t("next"))}
    </nav>
  );
}

export function GiftPageView({ token, page }: GiftPageViewProps) {
  const t = useTranslations("collection.giftPage");
  const { gifts, total, showPrices } = page;
  return (
    <Frame title={t("title")}>
      <div className="max-w-prose space-y-3">
        <p>{t("intro")}</p>
        {total > 0 && (
          <>
            <p>{t("howToBuy")}</p>
            <p>{t("notReserved")}</p>
            {showPrices && <p>{t("estimates")}</p>}
          </>
        )}
      </div>
      <p className="font-medium text-[var(--text-primary)]">
        {total === 0 ? t("empty") : t("count", { count: total })}
      </p>
      {gifts.length > 0 && (
        <ul className="divide-y divide-[var(--line)]">
          {gifts.map((gift, nth) => {
            const nameId = `gift-${nth}`;
            return (
              // Nothing names a gift but its place: ids stay on the server.
              <li
                key={nameId}
                aria-labelledby={nameId}
                className="py-6 first:pt-0"
              >
                <GiftCard
                  gift={gift}
                  nameId={nameId}
                  showPrices={showPrices}
                  loadsFirst={nth < FIRST_ON_SCREEN}
                />
              </li>
            );
          })}
        </ul>
      )}
      <Pages token={token} page={page} />
      <footer className="flex flex-col items-center gap-2 border-t border-[var(--line)] pt-6">
        <ReportButton target={{ type: "wishlist", id: token }} />
        <ReportProblemLine />
      </footer>
    </Frame>
  );
}

/** What a visitor over the budget reads: the same for every link, whether it opens anything or not. */
export function GiftPageBusy() {
  const t = useTranslations("collection.giftPage");
  return (
    <Frame title={t("busyTitle")}>
      <p className="max-w-prose">{t("busy")}</p>
    </Frame>
  );
}
