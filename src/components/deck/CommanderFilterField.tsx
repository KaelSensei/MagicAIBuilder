"use client";
/**
 * The commanders of the library's filter: one toggle per commander of the
 * player's decks, with its number of decks, and one for the decks that have
 * none (I-01, the library filter line of
 * `docs/product/specs/i01-deck-editor-workflow.md`).
 *
 * Deck-building context, UI. Controlled: the page owns the choices and applies
 * them (`filterDecksByTraits`). A long list scrolls inside its own frame, so
 * the other filters stay near on a phone, and a field narrows it by name.
 *
 * @module components/deck/CommanderFilterField
 */
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Input } from "@/components/ui/Input";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { cn } from "@/components/ui/utils";
import {
  libraryCommanders,
  narrowCommanders,
  withCommanderToggled,
  type CommanderChoice,
} from "@/lib/deck/library-commanders";
import type { Deck } from "@/lib/deck/types";
import { FilterToggle, FilterToggleGroup } from "./FilterToggle";

/** Up to this many choices are read at a glance, without a field to type in. */
const GLANCE_COUNT = 8;

interface CommanderFilterFieldProps {
  /** The player's whole library: the counts do not follow the other filters. */
  readonly decks: readonly Deck[];
  readonly value: readonly CommanderChoice[];
  readonly onChange: (value: readonly CommanderChoice[]) => void;
}

/** The commander toggles; a deck passes with any of the pressed ones. */
export function CommanderFilterField({
  decks,
  value,
  onChange,
}: CommanderFilterFieldProps) {
  const t = useTranslations("deck.home.traitFilter");
  const [typed, setTyped] = useState("");
  const offered = libraryCommanders(decks, value);
  const isLong = offered.length > GLANCE_COUNT;
  const listed = isLong ? narrowCommanders(offered, typed, value) : offered;
  const isNameFound =
    !isLong ||
    narrowCommanders(offered, typed, []).some(
      ({ commander }) => commander !== null
    );

  return (
    <FilterToggleGroup label={t("commander")}>
      {isLong && (
        <Input
          value={typed}
          onChange={(event) => setTyped(event.target.value)}
          placeholder={t("findCommander")}
          aria-label={t("findCommander")}
          className={cn("w-full sm:max-w-sm", TOUCH_MIN_HEIGHT)}
        />
      )}
      {/* The padding keeps the focus outline inside the scrolling frame; the
          margin lines the toggles up with the other groups. */}
      <div className="-mx-1 flex max-h-56 w-[calc(100%+0.5rem)] flex-wrap gap-2 overflow-y-auto p-1">
        {listed.map(({ commander, deckCount }) => {
          const name = commander ?? t("noCommander");
          return (
            <FilterToggle
              key={commander ?? ""}
              pressed={value.includes(commander)}
              onPress={() => onChange(withCommanderToggled(value, commander))}
              accessibleName={t("commanderChoice", { name, count: deckCount })}
            >
              <span className="text-left">{name}</span>
              <span className="text-[var(--text-secondary)] tabular-nums">
                {deckCount}
              </span>
            </FilterToggle>
          );
        })}
      </div>
      <output className="w-full text-xs text-[var(--text-secondary)] empty:hidden">
        {!isNameFound && t("commanderNotFound")}
      </output>
    </FilterToggleGroup>
  );
}
