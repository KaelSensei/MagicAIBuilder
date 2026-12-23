/**
 * Finds the printing each row of a collection file names (I-26 requirements 2
 * and 4).
 *
 * Collection context, application. A row is asked for by its Scryfall id, then
 * by its set and number, then by its name. A name only tells a card the catalog
 * knows from one it does not: it never picks a printing. Printings the player
 * already owns are not asked for, so importing the same export again by its ids
 * sends no request.
 *
 * @module collection/import/resolve-printings
 */
import { forEachSequential } from "@/lib/async/sequential";
import { scryfallCollectionLookupNames } from "@/lib/scryfall/name-index";
import { cardNameKey, printingNameKeys } from "./card-names";
import type { ImportRow, LeftOutReason, LeftOutRow } from "./import-rows";
import {
  CATALOG_BATCH_SIZE,
  type CatalogPrinting,
  type PrintingAsk,
  type PrintingCatalog,
} from "./printing-catalog";

/** What a collection row stores of its printing. */
export type StoredPrinting = Pick<
  CatalogPrinting,
  "scryfallId" | "name" | "price" | "imageUri"
>;

/** A row and the printing it names. */
export interface ResolvedRow {
  readonly row: ImportRow;
  readonly printing: StoredPrinting;
}

/** Every row, either with its printing or left out with the reason. Both keep the file's order. */
export interface ResolvedRows {
  readonly found: readonly ResolvedRow[];
  readonly leftOut: readonly LeftOutRow[];
}

/** What {@link resolvePrintings} works from. */
export interface ResolvePrintingsInput {
  readonly rows: readonly ImportRow[];
  /** The printings of the player's collection. */
  readonly owned: readonly StoredPrinting[];
  readonly catalog: PrintingCatalog;
  /** Called after each question with how many rows are settled, found or not. */
  readonly onProgress?: (settledRows: number) => void;
  /** Stops before the next question; the promise then rejects. */
  readonly signal?: AbortSignal;
}

/** One question for the catalog. Two rows with the same key share its answer. */
interface Question {
  readonly key: string;
  readonly ask: PrintingAsk;
}

/** The answers so far, by question; null when the catalog does not know the card. */
type Answers = Map<string, CatalogPrinting | null>;

type Decision =
  | { readonly kind: "found"; readonly printing: StoredPrinting }
  | { readonly kind: "left-out"; readonly reason: LeftOutReason }
  /** The answer to `question` is not known yet. */
  | { readonly kind: "open"; readonly question: Question };

/**
 * @returns every row's outcome
 * @throws when the catalog does not answer, or the signal is aborted: nothing
 *   is then known, and no card is called missing
 */
export async function resolvePrintings({
  rows,
  owned,
  catalog,
  onProgress,
  signal,
}: ResolvePrintingsInput): Promise<ResolvedRows> {
  const known = new Map(owned.map((printing) => [printing.scryfallId, printing]));
  const answers: Answers = new Map();
  const decide = (row: ImportRow) => decideRow(row, known, answers);
  let open = rows;

  const askBatch = async (questions: readonly Question[]): Promise<void> => {
    signal?.throwIfAborted();
    const printings = await catalog.find(questions.map(({ ask }) => ask));
    recordAnswers(answers, questions, printings);
    open = open.filter((row) => decide(row).kind === "open");
    onProgress?.(rows.length - open.length);
  };
  /** Each pass asks every open row's next question; a row has four at most. */
  const askUntilSettled = async (): Promise<void> => {
    const questions = openQuestions(open.map(decide));
    if (questions.length === 0) return;
    await forEachSequential(batchesOf(questions), askBatch);
    await askUntilSettled();
  };
  await askUntilSettled();
  signal?.throwIfAborted();
  return outcomeOf(rows, decide);
}

/** The first answer that settles a row, or its first question without one. */
function decideRow(
  row: ImportRow,
  known: ReadonlyMap<string, StoredPrinting>,
  answers: Answers
): Decision {
  const owned = row.scryfallId === null ? undefined : known.get(row.scryfallId);
  if (owned) return { kind: "found", printing: owned };
  for (const question of questionsOf(row)) {
    const answer = answers.get(question.key);
    if (answer === undefined) return { kind: "open", question };
    if (answer !== null) return settledBy(question.ask, row, answer);
  }
  return { kind: "left-out", reason: "not-found" };
}

/** What a printing means for the row that asked for it that way. */
function settledBy(
  ask: PrintingAsk,
  row: ImportRow,
  printing: CatalogPrinting
): Decision {
  if ("name" in ask) return { kind: "left-out", reason: "ambiguous-printing" };
  if ("scryfallId" in ask) return { kind: "found", printing };
  const agrees =
    row.name === "" || printingNameKeys(printing).includes(cardNameKey(row.name));
  return agrees
    ? { kind: "found", printing }
    : { kind: "left-out", reason: "other-card" };
}

/** What can be asked about a row, the surest question first. */
function questionsOf(row: ImportRow): readonly Question[] {
  const asks: PrintingAsk[] = [];
  if (row.scryfallId !== null) asks.push({ scryfallId: row.scryfallId });
  if (row.setCode !== null && row.collectorNumber !== null) {
    asks.push({ setCode: row.setCode, collectorNumber: row.collectorNumber });
  }
  if (row.name !== "") {
    const names = scryfallCollectionLookupNames(row.name);
    asks.push(...names.map((name) => ({ name })));
  }
  return asks.map((ask) => ({ key: askKey(ask), ask }));
}

function askKey(ask: PrintingAsk): string {
  if ("scryfallId" in ask) return `id:${ask.scryfallId}`;
  if ("name" in ask) return `name:${cardNameKey(ask.name)}`;
  return `number:${ask.setCode}:${ask.collectorNumber}`;
}

/** Files each question's printing, or that there is none. */
function recordAnswers(
  answers: Answers,
  questions: readonly Question[],
  printings: readonly CatalogPrinting[]
): void {
  const byKey = new Map<string, CatalogPrinting>();
  for (const printing of printings) {
    byKey.set(askKey({ scryfallId: printing.scryfallId }), printing);
    const { setCode, collectorNumber } = printing;
    byKey.set(askKey({ setCode, collectorNumber }), printing);
    for (const name of printingNameKeys(printing)) {
      byKey.set(`name:${name}`, printing);
    }
  }
  for (const { key } of questions) answers.set(key, byKey.get(key) ?? null);
}

function openQuestions(decisions: readonly Decision[]): readonly Question[] {
  const questions = new Map<string, Question>();
  for (const decision of decisions) {
    if (decision.kind === "open") {
      questions.set(decision.question.key, decision.question);
    }
  }
  return [...questions.values()];
}

function batchesOf(
  questions: readonly Question[]
): readonly (readonly Question[])[] {
  return Array.from(
    { length: Math.ceil(questions.length / CATALOG_BATCH_SIZE) },
    (_, index) =>
      questions.slice(
        index * CATALOG_BATCH_SIZE,
        (index + 1) * CATALOG_BATCH_SIZE
      )
  );
}

function outcomeOf(
  rows: readonly ImportRow[],
  decide: (row: ImportRow) => Decision
): ResolvedRows {
  const found: ResolvedRow[] = [];
  const leftOut: LeftOutRow[] = [];
  for (const row of rows) {
    const decision = decide(row);
    if (decision.kind === "found") {
      found.push({ row, printing: decision.printing });
    } else if (decision.kind === "left-out") {
      leftOut.push({ line: row.line, name: row.name, reason: decision.reason });
    }
  }
  return { found, leftOut };
}
