/**
 * The checklist of a project on paper: a table in black on white, one line per slot, with a box to
 * tick and room to write, or with what each slot holds (I-113 4.3).
 *
 * Deck interchange, pure. The caller words every text in the player's language;
 * `print-html-document.ts` prints the document alone, without the site around it.
 *
 * @module deck/projects/checklist-paper
 */
import { paperHtml } from "@/lib/paper-html";
import { escapeHtml } from "@/lib/text/escape-html";

/** One slot. */
export interface ChecklistPaperRow {
  /** Null for a box to tick. */
  readonly state: string | null;
  /** The colour identity in words. */
  readonly identity: string;
  /** The same as a card's symbols write it, "WU". */
  readonly letters: string;
  /** Empty when there is none, or to write it by hand. */
  readonly deck: string;
  /** What else the slot holds, a line each. */
  readonly details: readonly string[];
}

/** One checklist to print. */
export interface ChecklistPaper {
  /** The document language, a BCP 47 tag. */
  readonly lang: string;
  readonly projectName: string;
  readonly title: string;
  readonly notes: readonly string[];
  /** The headings: the state or the box, the identity, its letters, the deck. */
  readonly columns: readonly [string, string, string, string];
  readonly rows: readonly ChecklistPaperRow[];
}

const CHECKLIST_STYLE: readonly string[] = [
  "table { width: 100%; margin-top: 4mm; border-collapse: collapse; font-size: 10pt; line-height: 1.25; }",
  // A browser prints a table's head again on each page.
  "thead { display: table-header-group; }",
  "tr { break-inside: avoid; }",
  "th, td { padding: 1mm 2mm 1mm 0; border-bottom: 0.2mm solid #000; text-align: left; vertical-align: top; }",
  "tbody th { font-weight: normal; }",
  // Room to write a name by hand, and the 32 identities still fit one page, A4 or Letter.
  "tbody tr { height: 6.8mm; }",
  ".box { display: inline-block; }",
  ".deck { font-weight: bold; }",
  "td:last-child { width: 50%; overflow-wrap: anywhere; }",
];

const rowHtml = ({
  state,
  identity,
  letters,
  deck,
  details,
}: ChecklistPaperRow): string =>
  [
    `<tr><td>${state === null ? '<span class="box"></span>' : escapeHtml(state)}</td>`,
    `<th scope="row">${escapeHtml(identity)}</th>`,
    `<td>${escapeHtml(letters)}</td>`,
    "<td>",
    ...(deck === "" ? [] : [`<div class="deck">${escapeHtml(deck)}</div>`]),
    ...details.map((detail) => `<div>${escapeHtml(detail)}</div>`),
    "</td></tr>",
  ].join("");

/** @returns a complete HTML document, every text escaped */
export const checklistPaperHtml = (paper: ChecklistPaper): string =>
  paperHtml({
    lang: paper.lang,
    title: paper.projectName,
    style: CHECKLIST_STYLE,
    body: [
      "<header>",
      `<h1>${escapeHtml(paper.projectName)}</h1>`,
      `<h2>${escapeHtml(paper.title)}</h2>`,
      ...paper.notes.map((note) => `<p>${escapeHtml(note)}</p>`),
      "</header>",
      "<table>",
      "<thead><tr>",
      ...paper.columns.map(
        (column) => `<th scope="col">${escapeHtml(column)}</th>`
      ),
      "</tr></thead>",
      "<tbody>",
      ...paper.rows.map(rowHtml),
      "</tbody>",
      "</table>",
    ],
  });
