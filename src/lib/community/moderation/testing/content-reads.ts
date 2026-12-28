/**
 * Finds, in the source, every read of a table a moderator can hide rows of, and
 * every filter or author select written by hand beside one.
 *
 * Community context, moderation (test support). `public-surfaces.test.ts`
 * compares what this finds with the inventory it keeps. It reads the syntax
 * tree, so a comment or a string never counts.
 *
 * @module community/moderation/testing/content-reads
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";

/** Tables with a `moderationState`, and those that lead to one. */
const CONTENT_TABLES: ReadonlySet<string> = new Set([
  "deck",
  "deckComment",
  "deckBuild",
  "deckForkBuild",
  "deckRating",
  "cardPackage",
  "user",
  "savedPublicDeck",
  "publicDeckFolder",
]);

const READ_METHOD = /^(find|count$|aggregate$|groupBy$)/;
/** Skips the syntax tree of the files that cannot hold any of it. */
const WORTH_PARSING =
  /\.(find\w+|count|aggregate|groupBy)\s*\(|isPublic|shareEnabled|username: true|\$queryRaw/;

/** What one source file does with the content tables. */
export interface ContentReads {
  readonly file: string;
  /** Whether it reads one of the tables. */
  readonly reads: boolean;
  /** `isPublic: true` or `shareEnabled: true` written in a filter. */
  readonly handWrittenFilters: number;
  /** An author's username selected without their `moderationState`. */
  readonly unmaskedAuthors: number;
  readonly importsPublicContent: boolean;
}

function propertyName(node: ts.Node): string | null {
  return ts.isPropertyAssignment(node) &&
    (ts.isIdentifier(node.name) || ts.isStringLiteral(node.name))
    ? node.name.text
    : null;
}

function isTableRead(node: ts.Node): boolean {
  if (
    ts.isTaggedTemplateExpression(node) &&
    node.tag.getText().includes("$queryRaw")
  ) {
    return /"(Deck|DeckComment|DeckRating|CardPackage|User)"/.test(
      node.template.getText()
    );
  }
  if (!ts.isCallExpression(node)) return false;
  const method = node.expression;
  return (
    ts.isPropertyAccessExpression(method) &&
    READ_METHOD.test(method.name.text) &&
    ts.isPropertyAccessExpression(method.expression) &&
    CONTENT_TABLES.has(method.expression.name.text)
  );
}

/** Whether the property sits in a filter: under a `where`, or in one named so. */
function isInFilter(node: ts.Node): boolean {
  for (let parent = node.parent; parent; parent = parent.parent) {
    if (propertyName(parent) === "select") return false;
    if (propertyName(parent) === "where") return true;
    if (ts.isFunctionLike(parent) || ts.isVariableDeclaration(parent)) {
      return /where|filter/i.test(parent.name?.getText() ?? "");
    }
  }
  return false;
}

function isUnmaskedAuthor(node: ts.Node): boolean {
  if (propertyName(node) !== "username" || !node.getText().endsWith("true")) {
    return false;
  }
  return (
    ts.isObjectLiteralExpression(node.parent) &&
    !node.parent.properties.some(
      (property) => propertyName(property) === "moderationState"
    )
  );
}

/** What the source text of `file` does with the content tables. */
export function contentReadsOf(file: string, source: string): ContentReads {
  let reads = false;
  let handWrittenFilters = 0;
  let unmaskedAuthors = 0;
  const visit = (node: ts.Node): void => {
    if (isTableRead(node)) reads = true;
    const name = propertyName(node);
    if (
      (name === "isPublic" || name === "shareEnabled") &&
      node.getText().endsWith("true") &&
      isInFilter(node)
    ) {
      handWrittenFilters += 1;
    }
    if (isUnmaskedAuthor(node)) unmaskedAuthors += 1;
    ts.forEachChild(node, visit);
  };
  visit(ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true));
  return {
    file,
    reads,
    handWrittenFilters,
    unmaskedAuthors,
    importsPublicContent: /from "[^"]*public-content"/.test(source),
  };
}

function isProductionSource(path: string): boolean {
  return (
    /\.tsx?$/.test(path) &&
    !/\.test\.tsx?$/.test(path) &&
    !/(^|\/)(testing|test|fixtures|messages)\//.test(path)
  );
}

/** Every production file under `root` that touches the content tables. */
export function scanContentReads(root: string): readonly ContentReads[] {
  return readdirSync(root, { recursive: true, encoding: "utf8" })
    .filter(isProductionSource)
    .flatMap((path) => {
      const source = readFileSync(join(root, path), "utf8");
      if (!WORTH_PARSING.test(source)) return [];
      const found = contentReadsOf(path, source);
      const touches =
        found.reads ||
        found.handWrittenFilters > 0 ||
        found.unmaskedAuthors > 0;
      return touches ? [found] : [];
    })
    .sort((a, b) => a.file.localeCompare(b.file));
}
