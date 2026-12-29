/**
 * The paper the site prints: a complete HTML document in black on white, with the margins, the
 * titles and the box to tick that its sheets share.
 *
 * Shared kernel, pure. The swap sheets (I-55 7.4) and the project checklist (I-113 4.3) are written
 * on it; `print-html-document.ts` prints it alone. Not responsible for the registration sheet and
 * the proxies, whose layouts are their own.
 *
 * @module paper-html
 */
import { escapeHtml } from "@/lib/text/escape-html";

/** One document to print. */
export interface Paper {
  /** The document language, a BCP 47 tag. */
  readonly lang: string;
  /** The name of the document: a browser offers it as the name of a PDF. Escaped here. */
  readonly title: string;
  /** The rules of this kind of sheet, after the shared ones. */
  readonly style: readonly string[];
  /** The HTML of the body, its texts already escaped. */
  readonly body: readonly string[];
}

// Literal black and white: the tokens of the site are the screen's. The box is a border, because
// a browser leaves backgrounds out of what it prints.
const PAPER_STYLE: readonly string[] = [
  "@page { margin: 14mm; }",
  "body { margin: 0; color: #000; background: #fff; font: 11pt/1.4 Arial, Helvetica, sans-serif; }",
  "h1, h2 { overflow-wrap: anywhere; }",
  "h1 { font-size: 11pt; margin: 0; }",
  "h2 { font-size: 16pt; margin: 0; line-height: 1.25; }",
  "p { margin: 1mm 0 0; }",
  ".box { flex: none; width: 3.5mm; height: 3.5mm; margin-top: 0.7mm; border: 0.3mm solid #000; }",
  "small { font-size: 9pt; }",
  "@media screen { body { max-width: 186mm; margin: 12mm auto; padding: 0 4mm; } }",
];

/** @returns a complete HTML document */
export const paperHtml = ({ lang, title, style, body }: Paper): string =>
  [
    "<!DOCTYPE html>",
    `<html lang="${escapeHtml(lang)}">`,
    "<head>",
    '<meta charset="utf-8">',
    `<title>${escapeHtml(title)}</title>`,
    "<style>",
    ...PAPER_STYLE,
    ...style,
    "</style>",
    "</head>",
    "<body>",
    ...body,
    "</body>",
    "</html>",
  ].join("\n");
