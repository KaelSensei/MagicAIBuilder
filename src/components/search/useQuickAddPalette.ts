"use client";
/**
 * The quick-add palette's own state: its options, which one is highlighted,
 * the line that says what was just added, and what the combobox's keys do.
 *
 * Card catalog, quick add (I-37 slices 11.4, 22 and 23). The arrows move the
 * highlight through the cards, the decks then the commands and keep it inside
 * the list; Page Down goes to the next group (`quick-add-options`). On a card,
 * Enter adds to the zone on screen, Shift+Enter to the sideboard, Alt+Enter to
 * considering (`zoneForQuickAddChord`); on a deck, Enter opens it; on a command,
 * Enter closes the palette and runs it. Alt+R switches the
 * reading. Typing puts the highlight back on the first result and clears the
 * "added" line.
 *
 * Not responsible for: the line, the reading or the cards, which the host
 * owns; finding the decks (`useQuickOpenDecks`) or listing the
 * commands (`useBuilderCommands`); the Ctrl+K / ⌘K shortcut,
 * which `QuickAddPaletteHost` handles.
 *
 * @module search/useQuickAddPalette
 */
import { useCallback, useRef, useState, type KeyboardEvent } from "react";
import { useTranslations } from "next-intl";
import type { QuickAddPhase } from "@/components/search/QuickAddPhaseMessage";
import {
  useBuilderCommands,
  type BuilderCommandContext,
} from "@/components/search/useBuilderCommands";
import { useQuickOpenDecks } from "@/hooks/useQuickOpenDecks";
import type { DeckZone } from "@/lib/deck/types";
import { findCommands } from "@/lib/search/find-commands";
import {
  activeOptionIndex,
  moveHighlight,
  quickAddOptions,
  type QuickAddCommand,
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
  /** Adds the card; false when the deck refused it, which the caller tells the player. */
  readonly onAdd: (card: ScryfallCard, zone: DeckZone) => Promise<boolean>;
  /** The zone whose tab is open, which Enter adds to; the main deck by default. */
  readonly zone?: DeckZone;
  /** The builder page's part of its commands; left out, none is listed. */
  readonly builder?: BuilderCommandContext;
  /** The line after an add, when naming the zone does not say where the card went. */
  readonly addedNotice?: (name: string, zone: DeckZone) => string;
}

/** What the palette renders from: the options, the highlight and the handlers. */
export interface QuickAddPaletteState {
  /** The cards, the player's decks and the commands that match the line. */
  readonly options: readonly QuickAddOption[];
  readonly active: QuickAddOption | undefined;
  /** True when some of the player's decks could not be read. */
  readonly decksIncomplete: boolean;
  /** The "Added … to …" line, or null before an add and after typing. */
  readonly notice: string | null;
  /** A pressed option: adds the card to the zone on screen, opens the deck or runs the command. */
  readonly choose: (option: QuickAddOption) => void;
  readonly onKeyDown: (event: KeyboardEvent<HTMLInputElement>) => void;
  readonly onTextChange: (text: string) => void;
  /** For the dialog: runs the chosen command once it has closed. */
  readonly onClosed: () => void;
}

const NO_CARDS: readonly ScryfallCard[] = [];

/** Under the cards and the decks a line finds, a few commands, no more. */
const MAX_COMMANDS = 3;

/**
 * The palette's options, highlight, notice and keyboard.
 *
 * @param input - The line, the results, the reading and the host's actions
 * @returns The state and handlers the palette renders from
 */
export function useQuickAddPalette(
  input: QuickAddPaletteInput
): QuickAddPaletteState {
  const [highlightedKey, setHighlightedKey] = useHighlightedKey(input.open);
  const [notice, setNotice] = useState<string | null>(null);
  const addedNotice = useAddedNotice(input);
  // A line read as rules text is not the name of a deck.
  const quickOpen = useQuickOpenDecks({
    open: input.open,
    line: input.reading === "name" ? input.text : "",
  });
  const cards = input.phase === "results" ? input.cards : NO_CARDS;
  const openZone = input.zone ?? "main";
  const commands = useMatchingCommands(input);
  const options = quickAddOptions(cards, quickOpen.decks, commands);
  const { runOnceClosed, onClosed } = useCommandAfterClose();
  const activeIndex = activeOptionIndex(options, {
    key: highlightedKey,
    noCardFound: input.phase === "empty",
  });
  const active = options[activeIndex];

  async function addCard(card: ScryfallCard, zone: DeckZone) {
    const added = await input.onAdd(card, zone);
    setNotice(added ? addedNotice(card.name, zone) : null);
  }

  function choose(option: QuickAddOption) {
    switch (option.kind) {
      case "card":
        void addCard(option.card, openZone);
        return;
      case "deck":
        input.onOpenChange(false);
        quickOpen.openDeck(option.deck);
        return;
      case "command":
        // Its row says why it cannot act; the palette stays open.
        if (option.command.unavailable !== null) return;
        runOnceClosed(option.command.run);
        input.onOpenChange(false);
        return;
    }
    const _exhaustive: never = option;
    return _exhaustive;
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
    const zone = zoneForQuickAddChord(event, openZone);
    if (!zone || !active) return;
    event.preventDefault();
    if (active.kind === "card") void addCard(active.card, zone);
    // The zones are for cards: Shift+Enter and Alt+Enter open and run nothing.
    else if (!event.shiftKey && !event.altKey) choose(active);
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
    choose,
    onKeyDown,
    onTextChange,
    onClosed,
  };
}

/** The line that says a card was added and where: the host's own, or the zone's name. */
function useAddedNotice({
  addedNotice,
}: QuickAddPaletteInput): (name: string, zone: DeckZone) => string {
  const t = useTranslations("search");
  const zones = useTranslations("card");
  return (
    addedNotice ??
    ((name, zone) => t("quickAdd.added", { name, zone: zoneName(zone, zones) }))
  );
}

/**
 * The key of the option the player went to. Each opening starts with none:
 * Enter must not run again the command an earlier opening left highlighted.
 *
 * @param open - Whether the palette is open
 * @returns The key, or null when the player chose nothing, and its setter
 */
function useHighlightedKey(open: boolean) {
  const [highlightedKey, setHighlightedKey] = useState<string | null>(null);
  const [wasOpen, setWasOpen] = useState(open);
  if (wasOpen !== open) {
    setWasOpen(open);
    setHighlightedKey(null);
  }
  return [highlightedKey, setHighlightedKey] as const;
}

/**
 * The page's commands that answer the line: all of them over an empty line, and
 * none for a line of rules text.
 *
 * @param input - The line, its reading and the page's part
 * @returns The commands to list
 */
function useMatchingCommands(
  input: QuickAddPaletteInput
): readonly QuickAddCommand[] {
  const commands = useBuilderCommands(input.builder);
  if (input.reading === "oracle" && input.text.trim() !== "") return [];
  return findCommands(commands, input.text, MAX_COMMANDS);
}

/**
 * Keeps the chosen command until the palette has closed and given the focus
 * back, so that a dialog it opens returns the focus to the palette's opener,
 * and a field it focuses keeps the focus.
 *
 * @returns `runOnceClosed`, which receives the command, and `onClosed`, for the
 *   palette's `Modal`
 */
function useCommandAfterClose(): {
  readonly runOnceClosed: (run: () => void) => void;
  readonly onClosed: () => void;
} {
  const waiting = useRef<(() => void) | null>(null);
  const runOnceClosed = useCallback((run: () => void) => {
    waiting.current = run;
  }, []);
  const onClosed = useCallback(() => {
    const run = waiting.current;
    waiting.current = null;
    run?.();
  }, []);
  return { runOnceClosed, onClosed };
}

/**
 * The id of an option's element. The combobox points at it with
 * `aria-activedescendant`.
 *
 * @param option - A card, a deck or a command of the list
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
