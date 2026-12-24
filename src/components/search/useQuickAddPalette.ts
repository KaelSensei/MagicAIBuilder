"use client";
/**
 * The quick-add palette's own state: its options, which one is highlighted,
 * the line that says what was just added, and what the combobox's keys do.
 *
 * Card catalog, quick add (I-37 slices 11.4, 22 and 23). The arrows move the
 * highlight through the cards then the decks and keep it inside the list; Page
 * Down goes to the decks (`quick-add-options`). On a card, Enter adds to the
 * main deck, Shift+Enter to the sideboard, Alt+Enter to considering
 * (`zoneForQuickAddChord`); on a deck, Enter opens it. Alt+R switches the
 * reading. Typing puts the highlight back on the first result and clears the
 * "added" line.
 *
 * Not responsible for: the line, the reading or the cards, which the host
 * owns; finding the decks (`useQuickOpenDecks`); the Ctrl+K / ⌘K shortcut,
 * which `QuickAddPaletteHost` handles.
 *
 * @module search/useQuickAddPalette
 */
import { useMemo, useState, type KeyboardEvent } from "react";
import { useTranslations } from "next-intl";
import type { QuickAddPhase } from "@/components/search/QuickAddPhaseMessage";
import { useQuickOpenDecks } from "@/hooks/useQuickOpenDecks";
import type { DeckZone } from "@/lib/deck/types";
import {
  activeOptionIndex,
  moveHighlight,
  quickAddOptions,
  type QuickAddOption,
} from "@/lib/search/quick-add-options";
import {
  zoneForQuickAddChord,
  type QuickAddReading,
} from "@/lib/search/quick-add-query";
import type { ScryfallCard } from "@/lib/scryfall/types";

/** What the palette hands the hook: the line, the results and the host's actions. */
export interface QuickAddPaletteInput {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly text: string;
  readonly cards: readonly ScryfallCard[];
  readonly phase: QuickAddPhase;
  readonly reading: QuickAddReading;
  readonly onReadingChange: (reading: QuickAddReading) => void;
  readonly onTextChange: (text: string) => void;
  readonly onAdd: (card: ScryfallCard, zone: DeckZone) => void;
}

/** What the palette renders from: the options, the highlight and the handlers. */
export interface QuickAddPaletteState {
  /** The cards, then the player's decks that match the line. */
  readonly options: readonly QuickAddOption[];
  readonly active: QuickAddOption | undefined;
  /** True when some of the player's decks could not be read. */
  readonly decksIncomplete: boolean;
  /** The "Added … to …" line, or null before an add and after typing. */
  readonly notice: string | null;
  /** A pressed option: adds the card to the main deck, or opens the deck. */
  readonly choose: (option: QuickAddOption) => void;
  readonly onKeyDown: (event: KeyboardEvent<HTMLInputElement>) => void;
  readonly onTextChange: (text: string) => void;
}

const NO_CARDS: readonly ScryfallCard[] = [];

/**
 * The palette's options, highlight, notice and keyboard.
 *
 * @param input - The line, the results, the reading and the host's actions
 * @returns The state and handlers the palette renders from
 */
export function useQuickAddPalette(
  input: QuickAddPaletteInput
): QuickAddPaletteState {
  const t = useTranslations("search");
  const zones = useTranslations("card");
  const [highlightedKey, setHighlightedKey] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  // A line read as rules text is not the name of a deck.
  const quickOpen = useQuickOpenDecks({
    open: input.open,
    line: input.reading === "name" ? input.text : "",
  });
  const cards = input.phase === "results" ? input.cards : NO_CARDS;
  const options = useMemo(
    () => quickAddOptions(cards, quickOpen.decks),
    [cards, quickOpen.decks]
  );
  const activeIndex = activeOptionIndex(options, {
    key: highlightedKey,
    noCardFound: input.phase === "empty",
  });
  const active = options[activeIndex];

  function choose(option: QuickAddOption, zone: DeckZone = "main") {
    if (option.kind === "card") {
      input.onAdd(option.card, zone);
      setNotice(
        t("quickAdd.added", {
          name: option.card.name,
          zone: zoneName(zone, zones),
        })
      );
      return;
    }
    // The zones are for cards: Shift+Enter and Alt+Enter open no deck.
    if (zone !== "main") return;
    input.onOpenChange(false);
    quickOpen.openDeck(option.deck);
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (handleReadingToggle(event, input.reading, input.onReadingChange)) {
      return;
    }
    const next = moveHighlight(options, activeIndex, event.key);
    if (next) {
      event.preventDefault();
      setHighlightedKey(next.key);
      showOption(next);
      return;
    }
    const zone = zoneForQuickAddChord(event);
    if (!zone || !active) return;
    event.preventDefault();
    choose(active, zone);
  }

  function onTextChange(text: string) {
    setHighlightedKey(null);
    setNotice(null);
    input.onTextChange(text);
  }

  return {
    options,
    active,
    decksIncomplete: quickOpen.incomplete,
    notice,
    choose: (option) => choose(option),
    onKeyDown,
    onTextChange,
  };
}

/**
 * The id of an option's element. The combobox points at it with
 * `aria-activedescendant`.
 *
 * @param option - A card or a deck of the list
 * @returns The element's id
 */
export function quickAddOptionId(option: QuickAddOption): string {
  return `quick-add-option-${option.key}`;
}

/**
 * Scrolls the list to an option. The focus stays in the field, so the browser
 * does not do it by itself.
 *
 * @param option - The option about to be highlighted
 */
function showOption(option: QuickAddOption): void {
  document
    .getElementById(quickAddOptionId(option))
    ?.scrollIntoView({ block: "nearest" });
}

/**
 * Alt+R toggles the reading. The key is left alone with any other modifier.
 *
 * @param event - The combobox keydown
 * @param reading - The reading in force
 * @param onChange - Receives the other reading
 * @returns True when the key was the toggle
 */
function handleReadingToggle(
  event: KeyboardEvent<HTMLInputElement>,
  reading: QuickAddReading,
  onChange: (reading: QuickAddReading) => void
): boolean {
  if (
    event.key.toLowerCase() !== "r" ||
    !event.altKey ||
    event.shiftKey ||
    event.ctrlKey ||
    event.metaKey
  ) {
    return false;
  }
  event.preventDefault();
  onChange(reading === "name" ? "oracle" : "name");
  return true;
}

/**
 * The short zone name from the card catalogue.
 *
 * @param zone - The zone the card was added to
 * @param t - The `card` catalogue
 * @returns The zone's label
 */
function zoneName(
  zone: DeckZone,
  t: (key: "zoneMain" | "zoneSideboard" | "zoneConsidering") => string
): string {
  switch (zone) {
    case "main":
      return t("zoneMain");
    case "sideboard":
      return t("zoneSideboard");
    case "maybeboard":
      return t("zoneConsidering");
  }
  const _exhaustive: never = zone;
  return _exhaustive;
}
