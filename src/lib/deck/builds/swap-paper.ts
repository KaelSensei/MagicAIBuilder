/**
 * The swap kit, the swap sheets and the switch list on paper: an HTML document in black on white,
 * with a box to tick beside each card (I-55 7.4, 7.5).
 *
 * Deck interchange, pure. The caller words every text in the player's language;
 * `print-html-document.ts` prints the document alone, without the site around it.
 *
 * @module deck/builds/swap-paper
 */
import { paperHtml } from "@/lib/paper-html";
import { escapeHtml } from "@/lib/text/escape-html";

/** One line to tick. */
export interface PaperLine {
  readonly quantity: number;
  readonly name: string;
  /** What the group's title does not say: a place, a printing, the builds. */
  readonly note: string | null;
}

/** Lines under one title. */
export interface PaperGroup {
  readonly title: string;
  readonly lines: readonly PaperLine[];
}

/** One sheet: it starts on a page of its own, to go in the box of its build. */
export interface PaperSheet {
  readonly title: string;
  readonly notes: readonly string[];
  /** A group without a line is not printed. */
  readonly groups: readonly PaperGroup[];
}

/** Everything one press prints. */
export interface SwapPaper {
  /** The document language, a BCP 47 tag. */
  readonly lang: string;
  readonly deckName: string;
  /** The date, in words. */
  readonly date: string;
  readonly sheets: readonly PaperSheet[];
}

const SWAP_STYLE: readonly string[] = [
  "section + section { break-before: page; }",
  "h3, li { overflow-wrap: anywhere; }",
  "h3 { font-size: 11pt; margin: 5mm 0 1mm; border-bottom: 0.3mm solid #000; break-after: avoid; }",
  "ul { list-style: none; margin: 0; padding: 0; column-count: 2; column-gap: 8mm; }",
  "li { display: flex; gap: 2mm; padding: 0.7mm 0; break-inside: avoid; }",
];

const lineHtml = ({ quantity, name, note }: PaperLine): string =>
  `<li><span class="box"></span><span>${quantity} ${escapeHtml(name)}${
    note === null ? "" : ` <small>(${escapeHtml(note)})</small>`
  }</span></li>`;

const groupHtml = ({ title, lines }: PaperGroup): readonly string[] =>
  lines.length === 0
    ? []
    : [
        `<h3>${escapeHtml(title)}</h3>`,
        "<ul>",
        ...lines.map(lineHtml),
        "</ul>",
      ];

const sheetHtml = (
  { deckName, date }: SwapPaper,
  { title, notes, groups }: PaperSheet
): readonly string[] => [
  "<section>",
  "<header>",
  `<h1>${escapeHtml(deckName)}</h1>`,
  `<h2>${escapeHtml(title)}</h2>`,
  `<p>${escapeHtml(date)}</p>`,
  "</header>",
  ...notes.map((note) => `<p class="note">${escapeHtml(note)}</p>`),
  ...groups.flatMap(groupHtml),
  "</section>",
];

/** @returns a complete HTML document, every text escaped */
export const swapPaperHtml = (paper: SwapPaper): string =>
  paperHtml({
    lang: paper.lang,
    title: paper.deckName,
    style: SWAP_STYLE,
    body: paper.sheets.flatMap((sheet) => sheetHtml(paper, sheet)),
  });
