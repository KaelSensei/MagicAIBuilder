/**
 * What a page prints alone through `printHtmlDocument`, laid out as on paper: a headless browser has
 * no print dialog, so the printer is a double that keeps the document it was given.
 *
 * @module e2e/printed-paper
 */
import type { Page } from "@playwright/test";

/** Keeps what the page prints on its `body`, until it is loaded again. */
export const keepPrints = (page: Page) =>
  page.evaluate(() => {
    const append = document.body.append.bind(document.body);
    document.body.append = (...nodes) => {
      append(...nodes);
      for (const node of nodes) {
        if (!(node instanceof HTMLIFrameElement) || !node.contentWindow) {
          continue;
        }
        node.contentWindow.print = () => {
          document.body.dataset.printed =
            node.contentDocument?.documentElement.outerHTML;
        };
      }
    };
  });

/** @returns a new tab with what the last press printed, under the printer's styles; close it */
export async function openPrinted(page: Page): Promise<Page> {
  const html = await page.evaluate(() => document.body.dataset.printed);
  if (!html) throw new Error("Nothing was printed");
  const paper = await page.context().newPage();
  await paper.setContent(html);
  await paper.emulateMedia({ media: "print" });
  return paper;
}
