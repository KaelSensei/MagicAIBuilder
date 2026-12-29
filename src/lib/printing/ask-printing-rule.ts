/**
 * Asks the server which printing the player's pins, and the rule in force in a deck, give to cards
 * that enter that deck by their name alone (I-57 slices 5, 10 and 11). Every answer is for one deck:
 * two decks never share a request, nor the memory that there is no rule.
 *
 * Deck building, browser only, and loaded on demand: the builder's first load
 * has no room for it. It never throws and never blocks an addition: a card
 * without an answer keeps the printing it has.
 *
 * Two uses:
 *
 * - `one`: a card just added. Cards added while a request runs, or within
 *   {@link ASK_SPACING_MS} of the last one, share the next request of
 *   their deck.
 * - `many`: a list about to be added, asked in as few requests as it fits in.
 *
 * @module printing/ask-printing-rule
 */
import { forEachSequential } from "@/lib/async/sequential";
import { withRequestDeadline } from "@/lib/async/request-deadline";
import { isGuestDeckId } from "@/lib/deck/guest-deck";
import type { PrintingColumns } from "@/lib/deck/types";
import { isRecord } from "@/lib/guards";
import { MAX_RULED_NAMES, type RuledPrintingsAnswer } from "./ruled-printing";

/** Between two requests for cards added one by one: the account's limit is twenty a minute. */
export const ASK_SPACING_MS = 3_000;

/**
 * How long "this deck follows no rule and its player pinned nothing" is believed. It spares
 * such a player a request per card; a rule saved or a printing pinned in another
 * tab is followed within the minute.
 */
const NO_RULE_TTL_MS = 60_000;

/** What the player's rule gives to a list of cards. */
export interface RuledPrintings {
  /**
   * True once the server said that the deck follows a rule, its own or the player's: a card
   * without a printing is then one the rule could not decide. False when it follows none,
   * and when no answer tells.
   */
  readonly hasRule: boolean;
  /** The printing of each card a pin or the rule decided, by the name asked. */
  readonly byName: ReadonlyMap<string, PrintingColumns>;
  /** The cards asked whose pinned printing no longer exists; absent when there is none. */
  readonly lostPins?: ReadonlySet<string>;
}

const NONE: RuledPrintings = { hasRule: false, byName: new Map() };

/** The next request, still taking names. */
interface OpenBatch {
  readonly names: Set<string>;
  readonly answer: Promise<RuledPrintings>;
}

/** Until when each deck is believed to follow no rule. */
let noRuleUntil = new Map<string, number>();
let lastAskedAt = Number.NEGATIVE_INFINITY;
let running: Promise<unknown> = Promise.resolve();
const openBatches = new Map<string, OpenBatch>();

const isKnownWithoutRule = (deckId: string) =>
  Date.now() < (noRuleUntil.get(deckId) ?? 0);

/** The route and the page are deployed together: the shape is checked, not each column. */
function isAnswer(body: unknown): body is RuledPrintingsAnswer {
  return (
    isRecord(body) &&
    typeof body.hasRule === "boolean" &&
    (body.pins === undefined ||
      (isRecord(body.pins) && Array.isArray(body.pins.lost))) &&
    Array.isArray(body.printings) &&
    body.printings.every(
      (printing) => isRecord(printing) && isRecord(printing.columns)
    )
  );
}

/** One request, or null when it gave no answer. */
async function request(
  deckId: string,
  names: readonly string[]
): Promise<RuledPrintingsAnswer | null> {
  try {
    return await withRequestDeadline(async (signal) => {
      const response = await fetch("/api/printings/resolve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ deckId, names }),
        signal,
      });
      const body: unknown = response.ok ? await response.json() : null;
      return isAnswer(body) ? body : null;
    });
  } catch {
    return null;
  }
}

/** Whether the deck follows no rule and its player pinned nothing. */
const hasNothing = (answer: RuledPrintingsAnswer) =>
  !answer.hasRule && !answer.pins;

/** Asks for every name, and stops at the first request without an answer. */
async function ask(
  deckId: string,
  names: readonly string[]
): Promise<RuledPrintings> {
  // A rule saved while a request runs starts another memory: that answer must not hide it.
  const memory = noRuleUntil;
  const byName = new Map<string, PrintingColumns>();
  const lostPins = new Set<string>();
  let hasRule = false;
  let isStopped = false;
  const starts = Array.from(
    { length: Math.ceil(names.length / MAX_RULED_NAMES) },
    (_, index) => index * MAX_RULED_NAMES
  );
  await forEachSequential(starts, async (start) => {
    if (isStopped || isKnownWithoutRule(deckId)) return;
    const answer = await request(
      deckId,
      names.slice(start, start + MAX_RULED_NAMES)
    );
    if (!answer || hasNothing(answer)) {
      if (answer) memory.set(deckId, Date.now() + NO_RULE_TTL_MS);
      isStopped = true;
      return;
    }
    hasRule ||= answer.hasRule;
    for (const { name, columns } of answer.printings) byName.set(name, columns);
    for (const name of answer.pins?.lost ?? []) lostPins.add(name);
  });
  return { hasRule, byName, ...(lostPins.size > 0 && { lostPins }) };
}

const pause = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Opens a deck's next request: it leaves after the one running, and not too soon after it. */
function openNextBatch(deckId: string): OpenBatch {
  const names = new Set<string>();
  const send = async (): Promise<RuledPrintings> => {
    const wait = lastAskedAt + ASK_SPACING_MS - Date.now();
    if (wait > 0) await pause(wait);
    openBatches.delete(deckId);
    lastAskedAt = Date.now();
    return ask(deckId, [...names]);
  };
  const answer = running.then(send);
  running = answer;
  const batch = { names, answer };
  openBatches.set(deckId, batch);
  return batch;
}

/** Whether nothing is to be asked: a guest has no rule, and this deck may follow none. */
const isWithoutRule = (deckId: string) =>
  isGuestDeckId(deckId) || isKnownWithoutRule(deckId);

/** What one card came to. */
export interface PickedPrinting {
  /** The printing adding the card gives; absent when the card keeps the one it has. */
  readonly columns?: PrintingColumns;
  /** True when the player pinned a printing that no longer exists: `columns` is then the rule's. */
  readonly isPinLost: boolean;
}

/**
 * What the player's pin or rule gives to one card, asked with the others of the moment.
 *
 * @param deckId - the deck it goes to
 * @param name - Scryfall's English name of the card
 */
export async function pickOf(
  deckId: string,
  name: string
): Promise<PickedPrinting> {
  if (isWithoutRule(deckId)) return { isPinLost: false };
  const { names, answer } = openBatches.get(deckId) ?? openNextBatch(deckId);
  names.add(name);
  const { byName, lostPins } = await answer;
  return {
    columns: byName.get(name),
    isPinLost: lostPins?.has(name) === true,
  };
}

/**
 * The printing the player's pin or rule gives to a card just added.
 *
 * @param deckId - the deck it was added to
 * @param name - Scryfall's English name of the card
 * @returns its printing, or undefined when it keeps the one it has
 */
export const printingByRule = async (
  deckId: string,
  name: string
): Promise<PrintingColumns | undefined> => (await pickOf(deckId, name)).columns;

/**
 * The printings the player's rule gives to a list about to be added.
 *
 * @param deckId - the deck the list goes to; null when none is open
 * @param names - Scryfall's English names; a repeated one is asked once
 * @returns the printing of each card decided; none when the player saved no rule
 *   or the server did not answer
 */
export async function printingsByRule(
  deckId: string | null,
  names: readonly string[]
): Promise<RuledPrintings> {
  if (deckId === null || isWithoutRule(deckId)) return NONE;
  return ask(deckId, [...new Set(names)]);
}

/**
 * Forgets which decks followed no rule. Called once the player saves a rule, for one deck or for
 * all, or pins a printing, so that the next card follows it.
 */
export function printingRuleWasSaved(): void {
  noRuleUntil = new Map();
}
