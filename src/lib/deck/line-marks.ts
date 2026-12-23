/**
 * What a deck site writes beside a card on a decklist line: the mark of a commander, and the
 * player's tags and labels, which a deck does not keep (I-62 slice 1, I-37 requirement 7.6).
 *
 * Deck building, pure. The two text parsers share it, before `line-printing.ts` reads the rest of
 * the line: `import.ts` for a pasted list or a file, and `lib/import/decklist-parse.ts` for the
 * text a deck site serves.
 *
 * @module deck/line-marks
 */

/** A line's text without its site marks, and what they said. */
export interface MarkedLine {
  readonly text: string;
  /** Whether the line marks its card as a commander. */
  readonly isCommander: boolean;
  /** The tags left out, as the line writes them; empty when it has none. */
  readonly tags: readonly string[];
}

/** A card of the decklist, and the tags its line carries, which the deck does not keep. */
export interface TaggedLine {
  readonly name: string;
  readonly tags: readonly string[];
}

/** A line's text before some of its tags, and those tags. */
type TagSplit = Pick<MarkedLine, "text" | "tags">;

/**
 * TappedOut's commander mark, as `exports/tappedout.ts` writes it too. A finish mark may stand on
 * either side of it. No card name holds a `*` (Scryfall `name:/[\^*]/`, read 2026-12-23).
 */
const COMMANDER_MARK_PATTERN = /\s\*CMDR\*(?=\s|$)/i;

/**
 * Where Moxfield's tags start: `1 Name (SET) number *F* #tag #!globaltag`
 * (I-37 requirement 7.5). A tag may hold spaces, so the tags run to the end of the line. No card
 * name holds a space then `#` (Scryfall `name:/ #/`, read 2026-12-23).
 */
const TAGS_START_PATTERN = /\s#(?=[^\s#])/;

/**
 * Archidekt's colour label, last on a line: `^Have,#37d67a^`, a name and its colour. Archidekt
 * documents no syntax for it; the form is the one its pasted lists carry. No card name holds a
 * `^` (Scryfall `name:/[\^*]/`, read 2026-12-23).
 * A label is at most 100 characters here, so the pattern stays linear.
 */
const LABEL_PATTERN = /\s\^([^^]{1,100})\^$/;
/** The colour after a label's name. */
const LABEL_COLOUR_PATTERN = /,#[\da-f]{3,8}$/i;

/** Archidekt's label at the end of `text`, without its colour, and what comes before it. */
function splitLabel(text: string): TagSplit {
  const found = LABEL_PATTERN.exec(text);
  if (!found) return { text, tags: [] };
  const label = found[1].replace(LABEL_COLOUR_PATTERN, "").trim();
  return {
    text: text.slice(0, found.index).trimEnd(),
    tags: label === "" ? [] : [label],
  };
}

/** Moxfield's tags at the end of `text`, and what comes before them. */
function splitTags(text: string): TagSplit {
  const start = text.search(TAGS_START_PATTERN);
  if (start < 0) return { text, tags: [] };
  const tags = text
    .slice(start)
    .split("#")
    .map((tag) => tag.trim())
    .filter((tag) => tag !== "")
    .map((tag) => `#${tag}`);
  return { text: text.slice(0, start).trimEnd(), tags };
}

/**
 * Takes the marks of a deck site off a line's text, its count removed.
 *
 * @param cardText - the line after its count, trimmed
 * @returns the card's name with its printing, finish and category, whether it is a commander, and
 *   the tags left out
 */
export function splitLineMarks(cardText: string): MarkedLine {
  const unmarked = cardText.replace(COMMANDER_MARK_PATTERN, "");
  // The label goes before the tags: its colour starts with a `#` too.
  const labelled = splitLabel(unmarked);
  const tagged = splitTags(labelled.text);
  return {
    text: tagged.text,
    isCommander: unmarked !== cardText,
    tags: [...tagged.tags, ...labelled.tags],
  };
}
