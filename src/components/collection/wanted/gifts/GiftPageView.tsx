/**
 * The page a gift link opens: cards somebody would like to receive, for people who may not play (I-56
 * requirements 3.2 to 3.4).
 *
 * Collection context (ui), no state, rendered on the server. It says nothing of whose list it is.
 * What is being bought is not in its HTML, which is the same for everybody: the browser asks for it
 * once the visitor says that they are shopping (`GiftShopping`).
 *
 * @module components/collection/wanted/gifts/GiftPageView
 */
import { useTranslations } from "next-intl";
import { ReportProblemLine } from "@/components/bug-report/ReportProblemLine";
import { ReportButton } from "@/components/community/ReportButton";
import { ButtonLink } from "@/components/ui/ButtonLink";
import type { GiftPage } from "@/lib/collection/wanted/gifts/gift-page";
import { GiftCard } from "./GiftCard";
import { GiftFrame } from "./GiftFrame";
import {
  GiftShopping,
  ReservationSlot,
  ShoppingGate,
} from "./reservations/GiftShopping";

/** The cards on screen as a phone opens the page. */
const FIRST_ON_SCREEN = 2;

interface GiftPageViewProps {
  /** The link's token, which its other parts and a report are named by. */
  readonly token: string;
  readonly page: GiftPage;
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
    <GiftFrame status={t("status")} title={t("title")}>
      <GiftShopping token={token}>
        <div className="max-w-prose space-y-3">
          <p>{t("intro")}</p>
          {total > 0 && (
            <>
              <p>{t("howToBuy")}</p>
              {showPrices && <p>{t("estimates")}</p>}
            </>
          )}
        </div>
        {gifts.length > 0 && <ShoppingGate />}
        <p className="font-medium text-[var(--text-primary)]">
          {total === 0 ? t("empty") : t("count", { count: total })}
        </p>
        {gifts.length > 0 && (
          <ul className="divide-y divide-[var(--line)]">
            {gifts.map((gift, nth) => {
              const nameId = `gift-${nth}`;
              return (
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
                  {/* Three fields, not the whole gift: they travel to the browser again. */}
                  <ReservationSlot
                    gift={{
                      ref: gift.ref,
                      cardName: gift.cardName,
                      copies: gift.copies,
                    }}
                  />
                </li>
              );
            })}
          </ul>
        )}
      </GiftShopping>
      <Pages token={token} page={page} />
      <footer className="flex flex-col items-center gap-2 border-t border-[var(--line)] pt-6">
        <ReportButton target={{ type: "wishlist", id: token }} />
        <ReportProblemLine />
      </footer>
    </GiftFrame>
  );
}

/** What a visitor over the budget reads: the same for every link, whether it opens anything or not. */
export function GiftPageBusy() {
  const t = useTranslations("collection.giftPage");
  return (
    <GiftFrame status={t("status")} title={t("busyTitle")}>
      <p className="max-w-prose">{t("busy")}</p>
    </GiftFrame>
  );
}
