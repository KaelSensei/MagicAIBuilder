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
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useFormatter, useTranslations } from "next-intl";
import { Check, CopyPlus, Link2 } from "lucide-react";
import { BrandMark } from "@/components/layout/BrandMark";
import { Button } from "@/components/ui/Button";
import { useDeckStore } from "@/lib/deck/store";
import { forkPublicDeck } from "@/lib/db/deck-api";
import { Link } from "@/i18n/navigation";
import { commandSlotOf } from "@/lib/deck/bulk-edit-command-zone";
import {
  AVERAGE_MANA_VALUE_FORMAT,
  averageManaValue,
} from "@/lib/deck/average-mana-value";
import { manaCurveOf } from "@/lib/deck/curve-breakdown";
import { sharedDeckCurveCards } from "@/lib/deck/shared-deck-curve-cards";
import type { ApiCard, ApiSharedDeck } from "@/lib/deck/share-types";
import { logger } from "@/lib/logger";
import { bracketTagClass } from "./bracket-badge-styles";
import { ColorDistribution } from "./ColorDistribution";
import { DeckShowcase } from "./DeckShowcase";
import { DECK_PAGE_CLASS } from "./deck-showcase-layout";
import { ManaCurve } from "./ManaCurve";
import { TableViewLink } from "./TableViewLink";
import { ViewerExportButton } from "./ViewerExportButton";

/** Takes a chart out of its box: on this page a hairline separates sections. */
const FLAT_CHART_CLASS = "rounded-none border-0 bg-transparent p-0";

function computeColorDistribution(
  cards: readonly ApiCard[]
): Record<string, number> {
  const dist: Record<string, number> = {};
  for (const card of cards) {
    for (const color of card.colorIdentity) {
      dist[color] = (dist[color] ?? 0) + 1;
    }
  }
  return dist;
}

/** How many rows are filed under a category: rows, not copies (see B2-41). */
function rowsIn(cards: readonly ApiCard[], category: string): number {
  return cards.filter((card) => card.category === category).length;
}

/** The cards beside the list: commander, partner and companion, in that order. */
function commandZoneOf(cards: readonly ApiCard[]): readonly ApiCard[] {
  const inSlot = (slot: "commander" | "partner") =>
    cards.find((card) => commandSlotOf(card) === slot) ?? [];
  const companion =
    cards.find((card) => card.category === "companion" && !card.isCommander) ??
    [];
  return [inSlot("commander"), inSlot("partner"), companion].flat();
}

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
  gameChangers,
}: {
  readonly deck: ApiSharedDeck;
  readonly commanders: readonly ApiCard[];
  readonly gameChangers: number;
}) {
  const t = useTranslations("deck.share");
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
        <span
          className={`rounded border px-1 text-xs leading-[18px] font-medium tabular-nums ${bracketTagClass(deck.targetBracket)}`}
        >
          {t("bracketLabel")} {deck.targetBracket}
        </span>
        <span className="text-[var(--text-secondary)] first-letter:uppercase">
          {deck.format}
        </span>
        <span className="text-[var(--text-secondary)] tabular-nums">
          {t("cardCountLabel", { count: deck.cards.length })}
        </span>
        {gameChangers > 0 ? (
          <span className="tabular-nums">
            {t("gameChangerCount", { count: gameChangers })}
          </span>
        ) : null}
      </div>
    </header>
  );
}

/** Copies the deck into the reader's own decks, then opens the copy. */
function ForkButton({ deckId }: { readonly deckId: string }) {
  const t = useTranslations("deck.share");
  const router = useRouter();
  const { setActiveDeck } = useDeckStore();
  const [importing, setImporting] = useState(false);
  const [imported, setImported] = useState(false);

  const fork = async () => {
    if (importing) return;
    setImporting(true);
    try {
      const copy = await forkPublicDeck(deckId);
      await setActiveDeck(copy.id);
      setImported(true);
      setTimeout(() => router.push(`/builder/${copy.id}`), 800);
    } catch (err) {
      logger.error("Fork failed", "ShareDeckView", err);
    } finally {
      setImporting(false);
    }
  };

  let label = t("forkThisDeck");
  if (imported) label = t("imported");
  else if (importing) label = t("importing");

  return (
    <Button
      onClick={() => void fork()}
      disabled={importing || imported}
      className="w-full"
    >
      {imported ? (
        <Check className="h-4 w-4" aria-hidden="true" />
      ) : (
        <CopyPlus className="h-4 w-4" aria-hidden="true" />
      )}
      {label}
    </Button>
  );
}

/** Copies the page's address, then says so for two seconds. */
function CopyLinkButton() {
  const t = useTranslations("deck.share");
  const [copied, setCopied] = useState(false);

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(globalThis.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      logger.error("Copying the share link failed", "ShareDeckView", err);
    }
  };

  return (
    <Button
      variant="secondary"
      onClick={() => void copyLink()}
      className="mt-2 w-full"
    >
      {copied ? (
        <Check className="h-4 w-4" aria-hidden="true" />
      ) : (
        <Link2 className="h-4 w-4" aria-hidden="true" />
      )}
      {copied ? t("copiedLink") : t("copyLink")}
    </Button>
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

/** The deck in numbers. They count rows, as the pinned tests record (B2-41). */
function ShareStats({
  deck,
  averageValue,
  gameChangers,
}: {
  readonly deck: ApiSharedDeck;
  readonly averageValue: number;
  readonly gameChangers: number;
}) {
  const t = useTranslations("deck");
  const format = useFormatter();
  const { cards, budget } = deck;

  return (
    <div className="text-[0.8125rem]">
      <h3 className="pb-2 font-medium text-[var(--text-primary)]">
        {t("share.statsTitle")}
      </h3>
      <StatRow
        label={t("share.bracketLabel")}
        value={`${deck.targetBracket}`}
      />
      <StatRow label={t("share.totalCards")} value={`${cards.length}`} />
      <StatRow
        label={t("share.avgCmc")}
        value={format.number(averageValue, AVERAGE_MANA_VALUE_FORMAT)}
      />
      <StatRow label={t("stats.lands")} value={`${rowsIn(cards, "land")}`} />
      <StatRow
        label={t("share.creatures")}
        value={`${rowsIn(cards, "creature")}`}
      />
      <StatRow label={t("stats.ramp")} value={`${rowsIn(cards, "ramp")}`} />
      <StatRow label={t("stats.cardDraw")} value={`${rowsIn(cards, "draw")}`} />
      <StatRow
        label={t("stats.removal")}
        value={`${rowsIn(cards, "removal")}`}
      />
      {gameChangers > 0 ? (
        <StatRow label={t("share.gameChangers")} value={`${gameChangers}`} />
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
  /** The link's table view, without its locale. */
  readonly tableHref: string;
}

/**
 * The shared deck page.
 *
 * @param props - the deck as the share link serves it, and its table view
 */
export function ShareDeckView({ deck, tableHref }: ShareDeckViewProps) {
  const commandZone = useMemo(() => commandZoneOf(deck.cards), [deck.cards]);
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
  const colorDist = useMemo(
    () => computeColorDistribution(deck.cards),
    [deck.cards]
  );
  // The builder's rule on the builder's rows: the deck's own rows, the command zone set apart (I-37).
  const avgCmc = useMemo(() => averageManaValue(mainCards), [mainCards]);
  const gameChangers = deck.cards.filter((card) => card.isGameChanger).length;

  return (
    <div className="flex min-h-screen flex-col bg-[var(--background)]">
      <ShareTopBar />
      <main className={DECK_PAGE_CLASS}>
        <DeckShowcase
          commandZone={commandZone}
          cards={mainCards}
          header={
            <ShareHeader
              deck={deck}
              commanders={commanders}
              gameChangers={gameChangers}
            />
          }
          actions={
            <>
              <ForkButton deckId={deck.id} />
              <CopyLinkButton />
              <TableViewLink href={tableHref} className="mt-2 w-full" />
              <ViewerExportButton deck={deck} className="mt-2 w-full" />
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
              distribution={colorDist}
              titleAs="h3"
              className={FLAT_CHART_CLASS}
            />
            <ShareStats
              deck={deck}
              averageValue={avgCmc}
              gameChangers={gameChangers}
            />
          </div>
        </DeckShowcase>
      </main>
    </div>
  );
}
