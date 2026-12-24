"use client";
/**
 * What the in-deck filter says when it finds no card in the zone on screen, and
 * the way to the zones where it finds some (I-37 slice 6).
 *
 * Deck building (ui), drawn by `DeckFilterBar`, in its chunk.
 *
 * @module deck/DeckFilterNoMatch
 */
import { useTranslations } from "next-intl";
import type { DeckZone } from "@/lib/deck/types";
import { ZONES_IN_TAB_ORDER, type ZoneTally } from "@/lib/deck/zone-tally";

interface DeckFilterNoMatchProps {
  /** The zone on screen, where the filter finds nothing. */
  readonly zone: DeckZone;
  readonly tally: ZoneTally;
  readonly onOpenZone: (zone: DeckZone) => void;
}

/** The message, with one button per other zone that holds a match. */
export function DeckFilterNoMatch({
  zone,
  tally,
  onOpenZone,
}: DeckFilterNoMatchProps) {
  const t = useTranslations("builder.deckFilter");
  const others = ZONES_IN_TAB_ORDER.filter((other) => tally[other].shown > 0);
  return (
    <div className="flex flex-col items-center gap-2 px-3 py-6 text-center text-sm text-[var(--text-secondary)]">
      <p>{t("noMatch", { zone })}</p>
      {others.map((other) => (
        <button
          key={other}
          type="button"
          onClick={() => onOpenZone(other)}
          className="min-h-6 text-[var(--accent-text)] underline underline-offset-2 hover:text-[var(--text-primary)] [@media(pointer:coarse)]:min-h-11"
        >
          {t("showInZone", { count: tally[other].shown, zone: other })}
        </button>
      ))}
    </div>
  );
}
