/**
 * Prints a page as it stands, the guide of a public deck for example, although
 * its deck shows as text.
 *
 * Browser-only. The Text view leaves a sheet in the document that takes the
 * place of the page in anything printed (`DeckTextPrint` and its rule in
 * `globals.css`), so that the browser's own Print gives the text. A button that
 * prints something else sets it aside first.
 *
 * @module ui/print-page
 */

const TEXT_SHEET = "data-deck-print";

/** Prints the page without the text's sheet, which is back once it is printed. */
export function printPageWithoutText(): void {
  const sheet = document.querySelector(`[${TEXT_SHEET}]`);
  if (sheet) {
    sheet.removeAttribute(TEXT_SHEET);
    // Not right after `print()`: a phone's browser returns before it has printed.
    window.addEventListener(
      "afterprint",
      () => sheet.setAttribute(TEXT_SHEET, ""),
      { once: true }
    );
  }
  window.print();
}
