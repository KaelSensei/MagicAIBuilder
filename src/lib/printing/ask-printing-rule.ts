/**
 * Asks the server which printing the player's pins and saved rule give to cards
 * that enter a deck by their name alone (I-57 slices 5 and 11).
 *
 * Deck building, browser only, and loaded on demand: the builder's first load
 * has no room for it. It never throws and never blocks an addition: a card
 * without an answer keeps the printing it has.
 *
 * Two uses:
 *
 * - `one`: a card just added. Cards added while a request runs, or within
 *   {@link ASK_SPACING_MS} of the last one, share the next request.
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
 * How long "this player saved no rule and pinned nothing" is believed. It spares
 * such a player a request per card; a rule saved or a printing pinned in another
 * tab is followed within the minute.
 */
const NO_RULE_TTL_MS = 60_000;

/** What the player's rule gives to a list of cards. */
export interface RuledPrintings {
  /**
   * True once the server said that the player saved a rule: a card without a
   * printing is then one the rule could not decide. False when they saved none,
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

let noRuleUntil = 0;
let lastAskedAt = Number.NEGATIVE_INFINITY;
let running: Promise<unknown> = Promise.resolve();
let openBatch: OpenBatch | null = null;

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
  names: readonly string[]
): Promise<RuledPrintingsAnswer | null> {
  try {
    return await withRequestDeadline(async (signal) => {
      const response = await fetch("/api/printings/resolve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ names }),
        signal,
      });
      const body: unknown = response.ok ? await response.json() : null;
      return isAnswer(body) ? body : null;
    });
  } catch {
    return null;
  }
}

/** Whether the player saved no rule and pinned nothing. */
const hasNothing = (answer: RuledPrintingsAnswer) =>
  !answer.hasRule && !answer.pins;

/** Asks for every name, and stops at the first request without an answer. */
async function ask(names: readonly string[]): Promise<RuledPrintings> {
  const byName = new Map<string, PrintingColumns>();
  const lostPins = new Set<string>();
  let hasRule = false;
  let isStopped = false;
  const starts = Array.from(
    { length: Math.ceil(names.length / MAX_RULED_NAMES) },
    (_, index) => index * MAX_RULED_NAMES
  );
  await forEachSequential(starts, async (start) => {
    if (isStopped || Date.now() < noRuleUntil) return;
    const answer = await request(names.slice(start, start + MAX_RULED_NAMES));
    if (!answer || hasNothing(answer)) {
      if (answer) noRuleUntil = Date.now() + NO_RULE_TTL_MS;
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

/** Opens the next request: it leaves after the one running, and not too soon after it. */
function openNextBatch(): OpenBatch {
  const names = new Set<string>();
  const send = async (): Promise<RuledPrintings> => {
    const wait = lastAskedAt + ASK_SPACING_MS - Date.now();
    if (wait > 0) await pause(wait);
    openBatch = null;
    lastAskedAt = Date.now();
    return ask([...names]);
  };
  const answer = running.then(send);
  running = answer;
  return { names, answer };
}

/** Whether nothing is to be asked: a guest has no rule, and this player may have none. */
const isWithoutRule = (deckId: string) =>
  isGuestDeckId(deckId) || Date.now() < noRuleUntil;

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
  openBatch ??= openNextBatch();
  const { names, answer } = openBatch;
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
  return ask([...new Set(names)]);
}

/** Forgets that the player had neither rule nor pin. Called once they save one, so that the next card follows it. */
export function printingRuleWasSaved(): void {
  noRuleUntil = 0;
}
