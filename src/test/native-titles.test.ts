// @vitest-environment node
/**
 * The ratchet of I-64 requirement 4.5: no new native `title`.
 *
 * {@link RECORDED} holds the titles each shipped component still has. One more
 * fails, and so does one fewer until its line is lowered, so the record only
 * goes down, as the lint ratchet does (docs/engineering/quality-gate.md).
 */
import { describe, expect, it } from "vitest";
import { nativeTitleCount } from "./native-titles";
import { readShippedSources } from "./shipped-sources";

/**
 * The native titles left, by file. Lower a count when one goes; never raise it.
 *
 * The twelve left are the words of an icon that has no visible label, for a
 * mouse; a screen reader has them already. "What the marks and icons mean" under
 * the deck's cards (`DeckSigns`) writes those of the cards for a finger and a
 * keyboard. `ToolbarToggle` keeps its words in sight on a screen that cannot
 * hover, and `CardPanelToggle` is there from `lg` up, over a panel that names itself.
 */
const RECORDED: Readonly<Record<string, number>> = {
  "src/components/card/CardListItem.tsx": 2,
  "src/components/card/CardNoteInline.tsx": 1,
  "src/components/card/CardRowActions.tsx": 2,
  "src/components/deck/CardPanelToggle.tsx": 1,
  "src/components/deck/CardWarning.tsx": 1,
  "src/components/deck/DeckTableRow.tsx": 2,
  "src/components/deck/GridZoneCard.tsx": 2,
  "src/components/deck/ToolbarToggle.tsx": 1,
};

const HOW_TO_FIX =
  "A native `title` shows on a mouse hover only. For a new one, write visible text or use HelpTip " +
  "(src/components/help/HelpTip.tsx); an icon button takes an aria-label. For one removed, lower its count in RECORDED";

/** The components that have a native title, with how many. */
function nativeTitlesByFile(): Readonly<Record<string, number>> {
  return Object.fromEntries(
    readShippedSources()
      .filter(
        ({ path, source }) => path.endsWith(".tsx") && source.includes("title")
      )
      .map(({ path, source }) => [path, nativeTitleCount(source)] as const)
      .filter(([, count]) => count > 0)
  );
}

describe("nativeTitleCount", () => {
  it("counts the title of an HTML element", () => {
    expect(nativeTitleCount('<p title="Estimated">B3</p>')).toBe(1);
  });

  it("leaves out the title of a component, which draws it as a heading or names a dialog", () => {
    expect(
      nativeTitleCount("<Modal title={name}><p title={name}>B3</p></Modal>")
    ).toBe(1);
  });

  it("leaves out the title of a frame, which is its accessible name", () => {
    expect(nativeTitleCount("<iframe title={name} />")).toBe(0);
  });

  it("counts an animated element, and not a component read from an object", () => {
    expect(nativeTitleCount("<motion.button title={name} />")).toBe(1);
    expect(nativeTitleCount("<parts.Dialog title={name} />")).toBe(0);
  });
});

describe("native titles of the shipped components", () => {
  it("never grow, file by file", () => {
    expect(nativeTitlesByFile(), HOW_TO_FIX).toEqual(RECORDED);
  });
});
