"use client";
/**
 * What the card packages panel holds once it is open: the public library, the
 * player's own packages, and the form that makes one from the deck's cards.
 *
 * Deck building (ui), loaded on demand by `CardPackagesPanel` (I-71 slice 7).
 *
 * @module deck/CardPackagesContent
 */
import { useState } from "react";
import { useTranslations } from "next-intl";
import type { DeckCard } from "@/lib/deck/types";
import { CardPackageCreator } from "./CardPackageCreator";
import { CardPackageLibrary } from "./CardPackageLibrary";

/** What the panel hands to its content. */
export interface CardPackagesContentProps {
  readonly deckId: string;
  readonly cards: readonly DeckCard[];
  /** Called once a package's cards are in the deck. */
  readonly onApplied?: () => void | Promise<void>;
}

/** The packages, one list or the form at a time. */
export function CardPackagesContent({
  deckId,
  cards,
  onApplied,
}: CardPackagesContentProps) {
  const t = useTranslations("deck.cardPackages");
  const [mode, setMode] = useState<"library" | "mine" | "create">("library");
  const [refreshKey, setRefreshKey] = useState(0);

  return (
    <div className="border-t border-[var(--line)] p-4 pt-3">
      <div className="mb-3 grid grid-cols-3 rounded-md bg-[var(--background)] p-1">
        {(["library", "mine", "create"] as const).map((value) => (
          <button
            key={value}
            type="button"
            onClick={() => setMode(value)}
            className={`rounded px-2 py-1.5 text-xs ${mode === value ? "bg-[var(--surface-hover)] font-semibold" : "text-[var(--text-secondary)]"}`}
          >
            {t(value)}
          </button>
        ))}
      </div>
      {mode !== "create" ? (
        <CardPackageLibrary
          deckId={deckId}
          refreshKey={refreshKey}
          scope={mode}
          onApplied={onApplied}
          onCreate={() => setMode("create")}
        />
      ) : (
        <CardPackageCreator
          cards={cards}
          onCreated={() => {
            setRefreshKey((value) => value + 1);
            setMode("mine");
          }}
        />
      )}
    </div>
  );
}
