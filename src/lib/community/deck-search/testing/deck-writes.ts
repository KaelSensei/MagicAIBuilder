/**
 * Finds, in the source, every write of a table the search row is computed from, and whether the
 * row follows it in the same transaction (I-75 8.5).
 *
 * Community context, deck search (test support). `deck-writes.test.ts` compares what this finds
 * with the writes it knows change nothing. It reads the syntax tree, so a comment never counts.
 *
 * A write is synced when the function that holds its transaction also calls `syncDeckSearchRows`,
 * or when it runs inside `versionedWrite`, which does. A named function that writes without either
 * is a step: each of its callers is then checked in its place.
 *
 * Known limits: it knows a table by the name of its delegate (`tx.deck.update`) and a step by its
 * own name, so a delegate kept in a variable, or a nested write through another table, goes unseen.
 *
 * @module community/deck-search/testing/deck-writes
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";

/** The name of the call that rewrites the search row. */
const SYNC = "syncDeckSearchRows";
/** Calls whose callback is a transaction that ends with the sync. */
const SYNCED_TRANSACTION = "versionedWrite";
const TRANSACTION = "$transaction";

const TABLES: ReadonlySet<string> = new Set(["deck", "deckCard", "user"]);
const WRITE_METHOD = /^(create|update|upsert|delete)/;
/** A raw write of one of the tables, or of a table the code names at run time. */
const RAW_WRITE =
  /\b(?:UPDATE|INSERT INTO|DELETE FROM)\s+(?:"(?:Deck|DeckCard|User)"|\$\{)/;

/** Skips the syntax tree of the files that write none of it. */
const WORTH_PARSING =
  /\.(?:deck|deckCard|user)\s*\.(?:create|update|upsert|delete)|\b(?:UPDATE|INSERT INTO|DELETE FROM)\s/;
/** The application's client: what it writes is in no interactive transaction. */
const OUTSIDE_TRANSACTION = /^(?:prisma|client)\b/;

/** One source file, by its path under the root. */
export interface SourceText {
  readonly file: string;
  readonly text: string;
}

/** One write, or one call of a step, and where it stands. */
interface Site {
  readonly file: string;
  /** The nearest named function around it. */
  readonly unit: string;
  readonly synced: boolean;
  /** The step to look for the callers of, when the unit is a function other code can call. */
  readonly step: string | null;
}

/** The name a function goes by: its own, or that of what it is assigned to. */
function nameOf(node: ts.Node): string | null {
  if (ts.isFunctionDeclaration(node) || ts.isMethodDeclaration(node)) {
    return node.name?.getText() ?? null;
  }
  if (!ts.isArrowFunction(node) && !ts.isFunctionExpression(node)) return null;
  const { parent } = node;
  return ts.isVariableDeclaration(parent) || ts.isPropertyAssignment(parent)
    ? parent.name.getText()
    : null;
}

/** The last name of what a call calls: `$transaction` in `client.$transaction(…)`. */
function calleeOf(node: ts.CallExpression): string {
  const { expression } = node;
  return ts.isPropertyAccessExpression(expression)
    ? expression.name.text
    : expression.getText();
}

/** Every call under `node`. */
function callsIn(node: ts.Node): readonly ts.CallExpression[] {
  const calls: ts.CallExpression[] = [];
  const visit = (child: ts.Node): void => {
    if (ts.isCallExpression(child)) calls.push(child);
    ts.forEachChild(child, visit);
  };
  visit(node);
  return calls;
}

/** Whether the function at `node` is the callback of a call named `callee`. */
function isCallbackOf(node: ts.Node, callee: string): boolean {
  return (
    ts.isFunctionLike(node) &&
    ts.isCallExpression(node.parent) &&
    calleeOf(node.parent) === callee
  );
}

/** Where a write stands: climbs to its transaction, then to the function that has a name. */
function siteOf(file: string, write: ts.Node): Site {
  const isOutside = OUTSIDE_TRANSACTION.test(write.getText());
  let synced = false;
  let inTransaction = false;
  for (let node = write.parent; node; node = node.parent) {
    if (isCallbackOf(node, SYNCED_TRANSACTION)) synced = true;
    const unit = nameOf(node);
    const holdsTransaction = isCallbackOf(node, TRANSACTION);
    if (!inTransaction && (holdsTransaction || unit !== null)) {
      synced ||= callsIn(node).some((call) => calleeOf(call) === SYNC);
    }
    inTransaction ||= holdsTransaction;
    if (unit !== null) {
      const isStep =
        ts.isFunctionDeclaration(node) && !inTransaction && !isOutside;
      return {
        file,
        unit,
        synced: synced && !isOutside,
        step: isStep ? unit : null,
      };
    }
  }
  return { file, unit: "(module)", synced, step: null };
}

function isWrite(node: ts.Node): boolean {
  if (ts.isTaggedTemplateExpression(node)) {
    return RAW_WRITE.test(node.template.getText());
  }
  if (!ts.isCallExpression(node)) return false;
  const method = node.expression;
  return (
    ts.isPropertyAccessExpression(method) &&
    WRITE_METHOD.test(method.name.text) &&
    ts.isPropertyAccessExpression(method.expression) &&
    TABLES.has(method.expression.name.text)
  );
}

/** Every site of the sources where `matches` holds. */
function sitesWhere(
  sources: readonly SourceText[],
  matches: (node: ts.Node) => boolean
): readonly Site[] {
  return sources.flatMap(({ file, text }) => {
    const sites: Site[] = [];
    const visit = (node: ts.Node): void => {
      if (matches(node)) sites.push(siteOf(file, node));
      ts.forEachChild(node, visit);
    };
    visit(ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true));
    return sites;
  });
}

/** Every call of the function `step` of the file `home`, there and in the files that import it. */
function callersOf(
  sources: readonly SourceText[],
  step: string,
  home: string
): readonly Site[] {
  const isImported = new RegExp(String.raw`import[^;]*\b${step}\b[^;]*from`);
  return sitesWhere(
    sources.filter(({ file, text }) => file === home || isImported.test(text)),
    (node) =>
      ts.isCallExpression(node) &&
      ts.isIdentifier(node.expression) &&
      node.expression.text === step
  );
}

/** The writes the search row does not follow, as `file#function`, once each, sorted. */
export function unsyncedDeckWrites(
  sources: readonly SourceText[]
): readonly string[] {
  const unsynced = new Set<string>();
  const followed = new Set<string>();
  const pending = [
    ...sitesWhere(
      sources.filter(({ text }) => WORTH_PARSING.test(text)),
      isWrite
    ),
  ];
  for (let site = pending.pop(); site; site = pending.pop()) {
    const { file, unit, synced, step } = site;
    const place = `${file}#${unit}`;
    if (synced || (step !== null && followed.has(place))) continue;
    const callers = step === null ? [] : callersOf(sources, step, file);
    followed.add(place);
    if (callers.length === 0) unsynced.add(place);
    pending.push(...callers);
  }
  return [...unsynced].sort((a, b) => a.localeCompare(b));
}

/** Every production source under `root`. */
export function productionSources(root: string): readonly SourceText[] {
  return readdirSync(root, { recursive: true, encoding: "utf8" })
    .filter(
      (path) =>
        /\.tsx?$/.test(path) &&
        !/\.test\.tsx?$/.test(path) &&
        !/(^|\/)(testing|test)\//.test(path)
    )
    .map((file) => ({ file, text: readFileSync(join(root, file), "utf8") }));
}
