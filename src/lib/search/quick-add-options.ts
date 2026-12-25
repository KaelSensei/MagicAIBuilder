/**
 * The options quick add lists, cards then decks then commands, and how its keys
 * move the highlight through them.
 *
 * Card catalog, quick add (I-37 slices 11.4, 22 and 23), pure. Adding a card is
 * the palette's first purpose: the first card is highlighted by itself, and a
 * deck is only once the search has found no card, so that Enter pressed while
 * the cards are still searched never leaves the open deck. A command never is:
 * "Undo" is also a card, so only a player who goes to the command runs it.
 *
 * Not responsible for: what Enter does with the highlighted option.
 *
 * @module search/quick-add-options
 */
import type { ScryfallCard } from "@/lib/scryfall/types";

/** A deck the palette can open. */
export interface QuickAddDeck {
  readonly id: string;
  readonly name: string;
}

/** A command of the page the palette can run. */
export interface QuickAddCommand {
  readonly id: string;
  /** Its name, in the interface's language. */
  readonly name: string;
  /** Other words that find it, separated by spaces. */
  readonly words: string;
  /** Its key on the player's system, or null when it has none in force. */
  readonly shortcut: string | null;
  /** Why it cannot act now, in the interface's language; null when it can. */
  readonly unavailable: string | null;
  readonly run: () => void;
}

/** One line of the palette's list. `key` is unique across the three kinds. */
export type QuickAddOption =
  | {
      readonly kind: "card";
      readonly key: string;
      readonly card: ScryfallCard;
    }
  | {
      readonly kind: "deck";
      readonly key: string;
      readonly deck: QuickAddDeck;
    }
  | {
      readonly kind: "command";
      readonly key: string;
      readonly command: QuickAddCommand;
    };

/** What the player last highlighted, and where the card search stands. */
export interface QuickAddHighlight {
  /** The highlighted option's key, or null until the player moves. */
  readonly key: string | null;
  /** True once the card search has answered and found nothing. */
  readonly noCardFound: boolean;
}

/**
 * The palette's options in the order the arrows follow.
 *
 * @param cards - the search's cards
 * @param decks - the player's decks that match the line
 * @param commands - the page's commands that match the line
 * @returns the cards, then the decks, then the commands
 */
export function quickAddOptions(
  cards: readonly ScryfallCard[],
  decks: readonly QuickAddDeck[],
  commands: readonly QuickAddCommand[] = []
): readonly QuickAddOption[] {
  return [
    ...cards.map((card): QuickAddOption => ({
      kind: "card",
      key: card.id,
      card,
    })),
    ...decks.map((deck): QuickAddOption => ({
      kind: "deck",
      key: `deck-${deck.id}`,
      deck,
    })),
    ...commands.map((command): QuickAddOption => ({
      kind: "command",
      key: `command-${command.id}`,
      command,
    })),
  ];
}

/**
 * Which option is highlighted. A choice that is no longer listed falls back to
 * the first card, or to the first deck once no card can come.
 *
 * @param options - the options of {@link quickAddOptions}
 * @param highlight - the player's choice and where the card search stands
 * @returns the option's index, or -1 when none is highlighted
 */
export function activeOptionIndex(
  options: readonly QuickAddOption[],
  highlight: QuickAddHighlight
): number {
  const chosen = options.findIndex((option) => option.key === highlight.key);
  if (chosen >= 0) return chosen;
  const first = options[0];
  if (!first) return -1;
  switch (first.kind) {
    case "card":
      return 0;
    case "deck":
      return highlight.noCardFound ? 0 : -1;
    case "command":
      return -1;
  }
  const _exhaustive: never = first;
  return _exhaustive;
}

/** The first option of the group after the highlighted one, or of the last group. */
function nextGroupStart(
  options: readonly QuickAddOption[],
  activeIndex: number
): QuickAddOption | undefined {
  const isGroupStart = (option: QuickAddOption, index: number) =>
    option.kind !== options[index - 1]?.kind;
  const starts = options.filter(isGroupStart);
  const next = starts.find((start) => options.indexOf(start) > activeIndex);
  const target = next ?? starts.at(-1);
  // A lone group of cards has no group to go to.
  return target?.kind === "card" ? undefined : target;
}

/**
 * The option a key moves the highlight to. The arrows go one option at a time
 * and stop at both ends; Page Down goes to the next group, past a long list of
 * cards, and Page Up back to the top.
 *
 * @param options - the options of {@link quickAddOptions}
 * @param activeIndex - the highlighted option's index, or -1
 * @param key - the pressed key's name
 * @returns the option to highlight, or undefined when the key moves nothing
 */
export function moveHighlight(
  options: readonly QuickAddOption[],
  activeIndex: number,
  key: string
): QuickAddOption | undefined {
  switch (key) {
    case "ArrowDown":
      return options[Math.min(activeIndex + 1, options.length - 1)];
    case "ArrowUp":
      return options[Math.max(activeIndex - 1, 0)];
    case "PageDown":
      return nextGroupStart(options, activeIndex);
    case "PageUp":
      return options[0];
    default:
      return undefined;
  }
}
