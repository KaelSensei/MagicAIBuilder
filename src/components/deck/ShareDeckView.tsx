"use client";
/**
 * The read-only page a share link opens (`/share/[token]`): the commander
 * beside the deck's cards, then its stats, its mana curve and its colours.
 *
 * Deck-sharing UI. The page has its own one-line header instead of the app's:
 * a link holder may have no account, so only the way home and the fork are
 * offered. Every colour is a theme token, so it reads in both themes (I-13,
 * design audit S5).
 *
 * @module components/deck/ShareDeckView
 */
import { useMemo, type ReactNode } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { Check, CopyPlus, Link2 } from "lucide-react";
import { ReportProblemLine } from "@/components/bug-report/ReportProblemLine";
import { ReportButton } from "@/components/community/ReportButton";
import { BrandMark } from "@/components/layout/BrandMark";
import { Button } from "@/components/ui/Button";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { cn } from "@/components/ui/utils";
import { useDeckFork, type DeckForkState } from "@/hooks/useDeckFork";
import { useStoredFormatName } from "@/hooks/useStoredFormatName";
import { useExportedDeck } from "@/hooks/useExportedDeck";
import { usePageLinkCopy } from "@/hooks/usePageLinkCopy";
import { Link } from "@/i18n/navigation";
import {
  commandSlotOf,
  commandZoneRowsOf,
} from "@/lib/deck/bulk-edit-command-zone";
import {
  AVERAGE_MANA_VALUE_FORMAT,
  averageManaValue,
} from "@/lib/deck/average-mana-value";
import { pathOnBuild } from "@/lib/deck/builds/build-path";
import { manaCurveOf } from "@/lib/deck/curve-breakdown";
import type { PlayedDeckCounts } from "@/lib/deck/played-deck-counts";
import { printedTargetBracket } from "@/lib/deck/printed-target-bracket";
import { sharedDeckCounts } from "@/lib/deck/shared-deck-counts";
import { sharedDeckCurveCards } from "@/lib/deck/shared-deck-curve-cards";
import type { ApiCard, ApiSharedDeck } from "@/lib/deck/share-types";
import { bracketTagClass } from "./bracket-badge-styles";
import { ColorDistribution } from "./ColorDistribution";
import { DeckActionFailure } from "./DeckActionRefusal";
import { DeckShowcase } from "./DeckShowcase";
import { DECK_PAGE_CLASS } from "./deck-showcase-layout";
import { ForkFollowUp } from "./ForkFollowUp";
import { ManaCurve } from "./ManaCurve";
import { TableViewLink } from "./TableViewLink";
import { ViewerExportButton } from "./ViewerExportButton";

/** Takes a chart out of its box: on this page a hairline separates sections. */
const FLAT_CHART_CLASS = "rounded-none border-0 bg-transparent p-0";

/** The way home and the page's status, above the deck. */
function ShareTopBar() {
  const t = useTranslations("deck.share");
  return (
    <div className="flex h-16 items-center justify-between border-b border-[var(--line)] px-4 md:px-6">
      <Link
        href="/"
        className="flex items-center gap-2.5 text-[0.9375rem] font-semibold text-[var(--text-primary)]"
      >
        <BrandMark />
        MagicAIBuilder
      </Link>
      <span className="text-[0.8125rem] text-[var(--text-secondary)]">
        {t("readOnly")}
      </span>
    </div>
  );
}

/** The deck's name, its commanders and its facts. */
function ShareHeader({
  deck,
  commanders,
  counts,
}: {
  readonly deck: ApiSharedDeck;
  readonly commanders: readonly ApiCard[];
  readonly counts: PlayedDeckCounts;
}) {
  const t = useTranslations("deck.share");
  const formatName = useStoredFormatName();
  const bracket = printedTargetBracket(deck);
  const namesakes = commanders.map((card) => card.name).join(" + ");

  return (
    <header data-testid="share-header">
      <h1 className="text-[1.75rem] leading-tight font-semibold tracking-[-0.02em] text-balance text-[var(--text-primary)] md:text-[2.25rem]">
        {deck.name}
      </h1>
      {namesakes && namesakes !== deck.name ? (
        <p className="mt-1.5 text-[var(--text-secondary)]">{namesakes}</p>
      ) : null}
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-[0.8125rem] text-[var(--text-secondary)]">
        {bracket === null ? null : (
          <span
            className={`rounded border px-1 text-xs leading-[18px] font-medium tabular-nums ${bracketTagClass(bracket)}`}
          >
            {t("bracketLabel")} {bracket}
          </span>
        )}
        <span className="text-[var(--text-secondary)]">
          {formatName(deck.format)}
        </span>
        <span className="text-[var(--text-secondary)] tabular-nums">
          {t("cardCountLabel", { count: counts.totalCards })}
        </span>
        {bracket !== null && counts.gameChangersCount > 0 ? (
          <span className="tabular-nums">
            {t("gameChangerCount", { count: counts.gameChangersCount })}
          </span>
        ) : null}
      </div>
    </header>
  );
}

/** The button's label for each state of the copy; a refusal leaves it ready. */
const FORK_LABEL = {
  idle: "forkThisDeck",
  checking: "importing",
  choosing: "forkThisDeck",
  copying: "importing",
  copied: "imported",
  refused: "forkThisDeck",
} as const satisfies Record<DeckForkState["status"], string>;

/** Copies the deck into the reader's own decks and opens it, or says why not. */
function ForkButton({
  deckId,
  buildSlug,
}: {
  readonly deckId: string;
  readonly buildSlug?: string;
}) {
  const t = useTranslations("deck.share");
  const { state, fork, stopChoosing } = useDeckFork(deckId, { buildSlug });
  const Icon = state.status === "copied" ? Check : CopyPlus;

  return (
    <>
      <Button
        onClick={() => void fork()}
        // Not `disabled` while checking: the dialog that may follow gives the focus back here.
        aria-disabled={state.status === "checking"}
        disabled={state.status === "copying" || state.status === "copied"}
        className={cn("w-full aria-disabled:opacity-50", TOUCH_MIN_HEIGHT)}
      >
        <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
        {t(FORK_LABEL[state.status])}
      </Button>
      <ForkFollowUp
        deckId={deckId}
        buildSlug={buildSlug}
        state={state}
        onStopChoosing={stopChoosing}
        className="mt-2"
      />
    </>
  );
}

/** Copies the page's address, then says so for two seconds, or that it could not. */
function CopyLinkButton() {
  const t = useTranslations("deck.share");
  const { copied, refused, copyLink } = usePageLinkCopy();

  return (
    <>
      <Button
        variant="secondary"
        onClick={() => void copyLink()}
        className={cn("mt-2 w-full", TOUCH_MIN_HEIGHT)}
      >
        {copied ? (
          <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
        ) : (
          <Link2 className="h-4 w-4 shrink-0" aria-hidden="true" />
        )}
        {copied ? t("copiedLink") : t("copyLink")}
      </Button>
      {refused ? (
        <DeckActionFailure className="mt-2">
          {t("copyLinkFailed")}
        </DeckActionFailure>
      ) : null}
    </>
  );
}

function StatRow({
  label,
  value,
}: {
  readonly label: string;
  readonly value: string;
}) {
  return (
    <div className="flex items-center justify-between border-b border-[var(--line)] py-1.5 last:border-b-0">
      <span className="text-[var(--text-secondary)]">{label}</span>
      <span className="text-[var(--text-primary)] tabular-nums">{value}</span>
    </div>
  );
}

/** The deck in numbers: the builder's, copies of the played cards (B2-41). */
function ShareStats({
  deck,
  averageValue,
  counts,
}: {
  readonly deck: ApiSharedDeck;
  readonly averageValue: number;
  readonly counts: PlayedDeckCounts;
}) {
  const t = useTranslations("deck");
  const format = useFormatter();
  const { budget } = deck;
  const bracket = printedTargetBracket(deck);

  return (
    <div className="text-[0.8125rem]">
      <h3 className="pb-2 font-medium text-[var(--text-primary)]">
        {t("share.statsTitle")}
      </h3>
      {bracket === null ? null : (
        <StatRow label={t("share.bracketLabel")} value={`${bracket}`} />
      )}
      <StatRow label={t("share.totalCards")} value={`${counts.totalCards}`} />
      <StatRow
        label={t("share.avgCmc")}
        value={format.number(averageValue, AVERAGE_MANA_VALUE_FORMAT)}
      />
      <StatRow label={t("stats.lands")} value={`${counts.lands}`} />
      <StatRow label={t("share.creatures")} value={`${counts.creatures}`} />
      <StatRow label={t("stats.ramp")} value={`${counts.ramp}`} />
      <StatRow label={t("stats.cardDraw")} value={`${counts.draw}`} />
      <StatRow label={t("stats.removal")} value={`${counts.removal}`} />
      {bracket !== null && counts.gameChangersCount > 0 ? (
        <StatRow
          label={t("share.gameChangers")}
          value={`${counts.gameChangersCount}`}
        />
      ) : null}
      {budget === null ? null : (
        <StatRow
          label={t("share.budgetPerCard")}
          value={t("share.budgetPerCardValue", {
            price: format.number(budget, {
              style: "currency",
              currency: "USD",
            }),
          })}
        />
      )}
    </div>
  );
}

interface ShareDeckViewProps {
  readonly deck: ApiSharedDeck;
  /** The link's token: its table view's address, and what a report names. */
  readonly token: string;
  /** The choice of the builds the owner shows, which the page renders on the server (I-55 9.3). */
  readonly builds?: ReactNode;
}

/**
 * The shared deck page.
 *
 * @param props - the deck as the share link serves it, and the link's token
 */
export function ShareDeckView({ deck, token, builds }: ShareDeckViewProps) {
  const buildSlug = deck.shownBuild?.slug;
  const exported = useExportedDeck(deck);
  const commandZone = useMemo(
    () => commandZoneRowsOf(deck.cards),
    [deck.cards]
  );
  const commanders = commandZone.filter((card) => commandSlotOf(card) !== null);
  const mainCards = useMemo(
    () => deck.cards.filter((card) => commandSlotOf(card) === null),
    [deck.cards]
  );
  // The builder's chart, from the builder's rows: same bars, parts, figures and card lists (I-37).
  const curveCards = useMemo(
    () => sharedDeckCurveCards(deck.cards),
    [deck.cards]
  );
  const manaCurve = useMemo(() => manaCurveOf(curveCards), [curveCards]);
  // The page lists every zone; its numbers are the builder's, for the deck you play (B2-41).
  const counts = useMemo(() => sharedDeckCounts(deck.cards), [deck.cards]);
  // The builder's rule on the builder's rows: the deck's own rows, the command zone set apart (I-37).
  const avgCmc = useMemo(() => averageManaValue(mainCards), [mainCards]);

  return (
    <div className="flex min-h-screen flex-col bg-[var(--background)]">
      <ShareTopBar />
      <main id="main-content" className={DECK_PAGE_CLASS}>
        <DeckShowcase
          deck={deck}
          commandZone={commandZone}
          cards={mainCards}
          header={
            <>
              <ShareHeader
                deck={deck}
                commanders={commanders}
                counts={counts}
              />
              {builds}
            </>
          }
          actions={
            <>
              <ForkButton
                key={buildSlug}
                deckId={deck.id}
                buildSlug={buildSlug}
              />
              <CopyLinkButton />
              <TableViewLink
                href={pathOnBuild(`/share/${token}/table`, buildSlug)}
                className="mt-2 w-full"
              />
              <ViewerExportButton deck={exported} className="mt-2 w-full" />
              <ReportButton
                target={{ type: "shareLink", id: token }}
                className="mt-3"
              />
            </>
          }
        >
          <div className="mt-4 grid gap-x-12 gap-y-10 border-t border-[var(--line)] pt-8 md:grid-cols-2 xl:grid-cols-3">
            <ManaCurve
              curve={manaCurve}
              averageManaValue={avgCmc}
              cards={curveCards}
              titleAs="h3"
              className={FLAT_CHART_CLASS}
            />
            <ColorDistribution
              distribution={counts.colorDistribution}
              titleAs="h3"
              className={FLAT_CHART_CLASS}
            />
            <ShareStats deck={deck} averageValue={avgCmc} counts={counts} />
          </div>
        </DeckShowcase>
      </main>
      <ReportProblemLine className="px-4 pb-8 md:px-6" />
    </div>
  );
}
