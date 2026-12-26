"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { ChevronDown, ChevronUp } from "lucide-react";
import type { DeckCard } from "@/lib/deck/types";
import type { CardZone } from "@/lib/playtest/engine";
import { useLocalizeDeckCard } from "@/components/card/LocalizedDeckTextContext";

/** No commanders: the default for formats without a command zone. */
const NO_COMMANDERS: ReadonlySet<string> = new Set();

interface GraveyardZoneProps {
  readonly graveyard: readonly DeckCard[];
  readonly exile: readonly DeckCard[];
  readonly onRestore: (cardId: string, from: CardZone, to: CardZone) => void;
  /** Cards that may return to the command zone (CR 903.9a). */
  readonly commanderIds?: ReadonlySet<string>;
}

interface ZoneListProps {
  readonly cards: readonly DeckCard[];
  readonly zone: "graveyard" | "exile";
  readonly onRestore: (cardId: string, from: CardZone, to: CardZone) => void;
  readonly commanderIds: ReadonlySet<string>;
}

function ZoneList({ cards, zone, onRestore, commanderIds }: ZoneListProps) {
  const t = useTranslations("playtest.graveyard");
  const localize = useLocalizeDeckCard();
  const [isOpen, setIsOpen] = useState(false);
  // The label and the empty message follow the zone, so the two call sites no
  // longer pass an English string down as a prop.
  const label = t(zone);

  return (
    <div className="space-y-2">
      {/* Header toggle */}
      <button
        type="button"
        onClick={() => setIsOpen((v) => !v)}
        className="w-full flex items-center justify-between py-1.5 px-2 bg-[var(--surface-hover)] hover:bg-[var(--surface-hover)] rounded-lg transition-colors"
        aria-label={label}
      >
        <span className="text-sm font-medium text-[var(--text-secondary)]">
          {label}: {t("cardCount", { count: cards.length })}
        </span>
        {isOpen ? (
          <ChevronUp size={14} className="text-[var(--text-secondary)]" />
        ) : (
          <ChevronDown size={14} className="text-[var(--text-secondary)]" />
        )}
      </button>

      {/* Card list */}
      {isOpen && (
        <div className="space-y-1 max-h-48 overflow-y-auto pl-2">
          {cards.length === 0 ? (
            <p className="text-xs text-[var(--text-secondary)] py-2">
              {zone === "graveyard" ? t("graveyardEmpty") : t("exileEmpty")}
            </p>
          ) : (
            [...cards].reverse().map((card) => (
              <div
                key={card.id}
                className="flex items-center justify-between gap-2 py-1.5 px-2 bg-[var(--surface-hover)] rounded"
              >
                <span className="text-xs text-[var(--text-primary)] truncate">{localize(card).name}</span>
                <div className="flex gap-1 flex-shrink-0">
                  <button
                    type="button"
                    onClick={() => onRestore(card.id, zone, "hand")}
                    className="min-h-6 px-2 py-0.5 text-[0.6875rem] bg-[var(--accent-soft)] hover:bg-[var(--surface-hover)] text-[var(--accent-text)] rounded transition-colors whitespace-nowrap"
                  >
                    {t("restoreToHand")}
                  </button>
                  <button
                    type="button"
                    onClick={() => onRestore(card.id, zone, "battlefield")}
                    className="min-h-6 px-2 py-0.5 text-[0.6875rem] bg-[var(--accent-soft)] hover:bg-[var(--surface-hover)] text-[var(--accent-text)] rounded transition-colors whitespace-nowrap"
                  >
                    → {t("play")}
                  </button>
                  {commanderIds.has(card.id) && (
                    <button
                      type="button"
                      onClick={() => onRestore(card.id, zone, "command")}
                      aria-label={t("returnToCommandZone", { name: localize(card).name })}
                      className="min-h-6 px-2 py-0.5 text-[0.6875rem] bg-[var(--accent-soft)] hover:bg-[var(--surface-hover)] text-[var(--accent-text)] rounded transition-colors whitespace-nowrap"
                    >
                      → {t("toCommandZone")}
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}

export function GraveyardZone({
  graveyard,
  exile,
  onRestore,
  commanderIds = NO_COMMANDERS,
}: GraveyardZoneProps) {
  return (
    <div className="bg-[var(--surface)] rounded-xl p-4 space-y-3">
      <ZoneList cards={graveyard} zone="graveyard" onRestore={onRestore} commanderIds={commanderIds} />
      <ZoneList cards={exile} zone="exile" onRestore={onRestore} commanderIds={commanderIds} />
    </div>
  );
}
