"use client";

/**
 * The hero's hand of seven cards, dealt again on demand.
 *
 * Landing (shell). The server renders `FIRST_HAND`, so the cards are in the
 * first HTML and a visitor without JavaScript still sees them. Each card is
 * shown whole and apart from its neighbours: Scryfall asks that the artist and
 * the copyright line stay visible (https://scryfall.com/docs/api/images, read
 * 2026-12-19). A phone shows the row at a readable size and scrolls it.
 *
 * @module landing/OpeningHand
 */
import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { cn } from "@/components/ui/utils";
import { buildScryfallImageUrl } from "@/lib/scryfall/images";
import { dealHand, FIRST_HAND, summarizeHand } from "./opening-hand";

/** The arc, one class per place: tilted out from the middle card, and lower. */
const ARC = [
  "md:translate-y-11 md:-rotate-[5.1deg]",
  "md:translate-y-5 md:-rotate-[3.4deg]",
  "md:translate-y-1 md:-rotate-[1.7deg]",
  "",
  "md:translate-y-1 md:rotate-[1.7deg]",
  "md:translate-y-5 md:rotate-[3.4deg]",
  "md:translate-y-11 md:rotate-[5.1deg]",
] as const;

/**
 * How many cards of the row a phone shows as the page opens. Their images go
 * first, so the four others do not slow them down. Those are still asked for
 * with the page, because a wide screen shows the whole hand.
 */
const CARDS_ON_A_PHONE = 3;

/**
 * The hand, what a player counts in it first, and the button that deals
 * another.
 */
export function OpeningHand() {
  const t = useTranslations("landing");
  const [{ cards, deal }, setHand] = useState({ cards: FIRST_HAND, deal: 0 });
  const summary = summarizeHand(cards);

  return (
    <div className="mt-12 md:mt-16">
      <ul
        aria-label={t("hand.label")}
        className="mx-auto flex max-w-[88rem] snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-8 [scrollbar-width:none] md:justify-center md:gap-4 md:overflow-visible md:px-12 md:pb-20"
      >
        {cards.map((card, index) => (
          <li
            key={`${deal}-${card.id}`}
            className={cn(
              "w-[40%] shrink-0 snap-start sm:w-[28%] md:w-auto md:min-w-0 md:flex-1",
              deal > 0 && "motion-safe:animate-deal"
            )}
            style={{ animationDelay: `${index * 45}ms` }}
          >
            <div
              className={cn(
                "rounded-[var(--radius-card)] bg-[var(--surface-elevated)]",
                ARC[index]
              )}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- Scryfall serves the sized WebP; next/image would add its runtime to the page's first load */}
              <img
                src={buildScryfallImageUrl(card.id)}
                alt={card.name}
                width={488}
                height={680}
                fetchPriority={index < CARDS_ON_A_PHONE ? "high" : "low"}
                className="block h-auto w-full rounded-[var(--radius-card)] transition-transform duration-300 ease-out hover:-translate-y-2 motion-reduce:transition-none motion-reduce:hover:translate-y-0"
              />
            </div>
          </li>
        ))}
      </ul>
      <div className="mx-auto max-w-[82rem] px-4 md:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--line)] py-4 text-sm text-[var(--text-secondary)]">
          <p aria-live="polite" className="tabular-nums">
            {t("hand.summary", {
              lands: summary.lands,
              spells: summary.spells,
              average: summary.averageManaValue,
            })}
          </p>
          <Button
            variant="secondary"
            onClick={() =>
              setHand((hand) => ({ cards: dealHand(), deal: hand.deal + 1 }))
            }
          >
            {t("hand.redraw")}
          </Button>
        </div>
      </div>
    </div>
  );
}
