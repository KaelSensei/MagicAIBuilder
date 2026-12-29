/**
 * Counts the native `title` attributes in a component's source, for the
 * ratchet of I-64 requirement 4.5 (`native-titles.test.ts`).
 *
 * Why: a browser shows a native `title` on a mouse hover only. Touch and
 * keyboard never see it, so it cannot carry information.
 *
 * It reads the syntax tree, so a comment or a string never counts. A title
 * that a component forwards counts once, on the element that receives it, and
 * not at each place that uses the component. A title inside a spread
 * (`{...props}`) is not seen.
 *
 * @module test/native-titles
 */
import ts from "typescript";

/** Elements whose `title` is their accessible name (WCAG 2.2 technique H64, https://www.w3.org/WAI/WCAG22/Techniques/html/H64). */
const FRAMES: ReadonlySet<string> = new Set(["iframe", "frame"]);

/**
 * Whether a JSX tag is an HTML element that shows `title` on hover, not a
 * component. In `motion.button` or `parts.Dialog`, the last name decides.
 */
function showsTitleOnHover(tag: string): boolean {
  const name = tag.slice(tag.lastIndexOf(".") + 1);
  return /^[a-z]/.test(name) && !FRAMES.has(name);
}

/**
 * @param source - the text of one `.tsx` file
 * @returns how many elements carry a native `title`, frames left out
 */
export function nativeTitleCount(source: string): number {
  const file = ts.createSourceFile(
    "component.tsx",
    source,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX
  );
  let count = 0;
  const visit = (node: ts.Node): void => {
    if (
      ts.isJsxAttribute(node) &&
      node.name.getText(file) === "title" &&
      showsTitleOnHover(node.parent.parent.tagName.getText(file))
    ) {
      count += 1;
    }
    ts.forEachChild(node, visit);
  };
  visit(file);
  return count;
}
