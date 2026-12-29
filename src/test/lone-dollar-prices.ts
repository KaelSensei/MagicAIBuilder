/**
 * Finds the places that name a card row's dollar price and forget its euro
 * price (I-96 slice 4), for the guard `lone-dollar-prices.test.ts`.
 *
 * Why: a deck row holds `price` and `priceEur`, both read from the same
 * printing. Many files copy a row column by column, so one that copies the
 * first alone would leave a row without its euros, or worse, with those of
 * another printing.
 *
 * It reads the syntax tree. A place is an object, a destructuring, a type or a
 * union of column names. One that names `price` is a row when it also names a
 * column only a card row has ({@link ROW_COLUMNS}). A spread (`{ ...row }`)
 * carries both prices, so it is not a place.
 *
 * @module test/lone-dollar-prices
 */
import ts from "typescript";
import type { ShippedSource } from "./shipped-sources";

/** Columns that tell a card row from anything else with a price. */
const ROW_COLUMNS = ["scryfallId", "imageUri", "artCropUri", "printingSource"];

/** The names a node lists, or null for a node that lists none. */
function namesListedBy(
  node: ts.Node,
  file: ts.SourceFile
): readonly string[] | null {
  if (ts.isObjectLiteralExpression(node)) {
    return node.properties.flatMap(({ name }) =>
      name ? [name.getText(file)] : []
    );
  }
  if (ts.isObjectBindingPattern(node)) {
    return node.elements.map(({ propertyName, name }) =>
      (propertyName ?? name).getText(file)
    );
  }
  if (ts.isInterfaceDeclaration(node) || ts.isTypeLiteralNode(node)) {
    return node.members.flatMap(({ name }) =>
      name ? [name.getText(file)] : []
    );
  }
  if (ts.isUnionTypeNode(node)) {
    return node.types.flatMap((type) =>
      ts.isLiteralTypeNode(type) && ts.isStringLiteral(type.literal)
        ? [type.literal.text]
        : []
    );
  }
  return null;
}

/**
 * @param code - one code file; its path tells whether it may hold JSX
 * @returns the line of each place that names a row's `price` without `priceEur`, from 1
 */
export function loneDollarPriceLines({
  path,
  source,
}: ShippedSource): readonly number[] {
  const file = ts.createSourceFile(path, source, ts.ScriptTarget.Latest, true);
  const lines: number[] = [];
  const visit = (node: ts.Node): void => {
    const names = namesListedBy(node, file);
    if (
      names?.includes("price") &&
      !names.includes("priceEur") &&
      ROW_COLUMNS.some((column) => names.includes(column))
    ) {
      const { line } = file.getLineAndCharacterOfPosition(node.getStart(file));
      lines.push(line + 1);
    }
    ts.forEachChild(node, visit);
  };
  visit(file);
  return lines;
}
