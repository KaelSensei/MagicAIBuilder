/**
 * The top of My Decks at desktop, tablet and phone widths: every control can be read and reached.
 * The search, the card filter, the format, the view, the sort and the two actions once shared one
 * row, so they covered each other and ran past the page's edge on a desktop. They now take three
 * rows: the title with the actions, the search with the view and the sort, then the folders with
 * the tools that open on demand.
 *
 * @module e2e/decks-header
 */
import type { Locator, Page } from "@playwright/test";
import { test, expect } from "./fixtures";
import { suppressOnboarding } from "./helpers";

interface Box {
  readonly name: string;
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
}

/** The boxes of the visible controls before the first deck, named for a readable failure. */
function controlBoxes(page: Page): Promise<readonly Box[]> {
  const controls: Locator = page
    .getByRole("main")
    .locator(":is(h1, label, legend, input, select, button):visible");
  return controls.evaluateAll((elements) => {
    const firstDeck = document.querySelector('[data-testid="deck-card"]');
    if (firstDeck === null) return [];
    return elements
      .filter(
        (element) =>
          (element.compareDocumentPosition(firstDeck) &
            Node.DOCUMENT_POSITION_FOLLOWING) !==
          0
      )
      .map((element) => {
        const { left, right, top, bottom } = element.getBoundingClientRect();
        const name =
          element.getAttribute("aria-label") ??
          element.textContent?.trim().slice(0, 30) ??
          "";
        return {
          name: `${element.tagName} ${name}`,
          left,
          right,
          top,
          bottom,
        };
      });
  });
}

/** Pairs of boxes that share more than a hairline. */
function overlaps(boxes: readonly Box[]): readonly string[] {
  return boxes.flatMap((a, index) =>
    boxes
      .slice(index + 1)
      .filter(
        (b) =>
          Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 &&
          Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1
      )
      .map((b) => `${a.name} / ${b.name}`)
  );
}

for (const { locale, width } of [
  { locale: "en", width: 1280 },
  { locale: "fr", width: 1280 },
  { locale: "fr", width: 1024 },
  { locale: "fr", width: 768 },
  { locale: "fr", width: 390 },
]) {
  test(`no control covers another or leaves the page, in ${locale} at ${width} px`, async ({
    page,
    seededDeck,
  }, testInfo) => {
    const name = `Header ${testInfo.testId}`;
    await seededDeck.create({ name });
    await suppressOnboarding(page);
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`/${locale}/decks`);
    // A deck card: the closed tools of the page also name the deck, in their lists.
    await expect(
      page.getByTestId("deck-card").filter({ hasText: name }).first()
    ).toBeVisible();

    const boxes = await controlBoxes(page);
    await testInfo.attach(`decks-${locale}-${width}`, {
      body: await page.screenshot(),
      contentType: "image/png",
    });

    expect(boxes.length).toBeGreaterThan(8);
    expect(overlaps(boxes)).toEqual([]);
    const main = await page.getByRole("main").boundingBox();
    const edge = (main?.x ?? 0) + (main?.width ?? 0);
    expect(
      boxes.filter(({ right }) => right > edge).map((b) => b.name)
    ).toEqual([]);
  });
}
