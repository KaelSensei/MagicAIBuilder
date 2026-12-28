/**
 * The swap kit, the swap sheets and the switch list on paper: an HTML document in black on white,
 * with a box to tick beside each card (I-55 7.4, 7.5).
 *
 * Deck interchange, pure. The caller words every text in the player's language;
 * `print-html-document.ts` prints the document alone, without the site around it.
 *
 * @module deck/builds/swap-paper
 */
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

// Literal black and white: the tokens of the site are the screen's. The box is a border, because
// a browser leaves backgrounds out of what it prints.
const PAPER_STYLE: readonly string[] = [
  "@page { margin: 14mm; }",
  "body { margin: 0; color: #000; background: #fff; font: 11pt/1.4 Arial, Helvetica, sans-serif; }",
  "section + section { break-before: page; }",
  "h1, h2, h3, li { overflow-wrap: anywhere; }",
  "h1 { font-size: 11pt; margin: 0; }",
  "h2 { font-size: 16pt; margin: 0; line-height: 1.25; }",
  "h3 { font-size: 11pt; margin: 5mm 0 1mm; border-bottom: 0.3mm solid #000; break-after: avoid; }",
  "p { margin: 1mm 0 0; }",
  "ul { list-style: none; margin: 0; padding: 0; column-count: 2; column-gap: 8mm; }",
  "li { display: flex; gap: 2mm; padding: 0.7mm 0; break-inside: avoid; }",
  ".box { flex: none; width: 3.5mm; height: 3.5mm; margin-top: 0.7mm; border: 0.3mm solid #000; }",
  "small { font-size: 9pt; }",
  "@media screen { body { max-width: 186mm; margin: 12mm auto; padding: 0 4mm; } }",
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
  [
    "<!DOCTYPE html>",
    `<html lang="${escapeHtml(paper.lang)}">`,
    "<head>",
    '<meta charset="utf-8">',
    `<title>${escapeHtml(paper.deckName)}</title>`,
    "<style>",
    ...PAPER_STYLE,
    "</style>",
    "</head>",
    "<body>",
    ...paper.sheets.flatMap((sheet) => sheetHtml(paper, sheet)),
    "</body>",
    "</html>",
  ].join("\n");
