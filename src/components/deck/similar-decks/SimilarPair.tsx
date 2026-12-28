"use client";
/**
 * One pair of similar decks: what they share, and the form that makes one a build of the other.
 *
 * Deck building (ui), loaded with `SimilarDecksDialog`.
 *
 * @module deck/similar-decks/SimilarPair
 */
import { useId, useState } from "react";
import { useTranslations } from "next-intl";
import { ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/components/ui/utils";
import type { FoundPair } from "@/lib/deck/builds/find-near-duplicates";
import { PairBuildForm } from "./PairBuildForm";

/** Props of {@link SimilarPair}. */
export interface SimilarPairProps {
  readonly pair: FoundPair;
  readonly onCreated: () => void;
}

/** The pair, its form folded until the player asks for it. */
export function SimilarPair({
  pair: { decks, percent, sharedCopies, largerSize },
  onCreated,
}: SimilarPairProps) {
  const t = useTranslations("deck.similar");
  const [isOpen, setIsOpen] = useState(false);
  const id = useId();
  const names = { first: decks[0].name, second: decks[1].name };
  return (
    <div className="space-y-2">
      <h3 className="font-semibold [overflow-wrap:anywhere]">
        {t("pair", names)}
      </h3>
      <p className="text-[var(--text-secondary)] tabular-nums">
        {t("share", { percent, shared: sharedCopies, size: largerSize })}
      </p>
      <Button
        variant="secondary"
        aria-expanded={isOpen}
        aria-controls={id}
        aria-label={t("makeNamed", names)}
        onClick={() => setIsOpen((current) => !current)}
      >
        {t("make")}
        <ChevronDown
          className={cn("h-3.5 w-3.5 shrink-0", isOpen && "rotate-180")}
          aria-hidden="true"
        />
      </Button>
      <div id={id} hidden={!isOpen}>
        {isOpen && <PairBuildForm decks={decks} onCreated={onCreated} />}
      </div>
    </div>
  );
}
