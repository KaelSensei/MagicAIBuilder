/**
 * What the phone gate checks inside a page: the size of its controls and that
 * no text is cut.
 *
 * The size is I-117 requirement 6.1: 44 px both ways for a button, a field and
 * a link drawn as a button, and 24 px high for any other link, unless it
 * stands in a sentence (the inline exception of WCAG 2.2 SC 2.5.8,
 * https://www.w3.org/TR/WCAG22/#target-size-minimum, read 2026-12-26).
 *
 * @module e2e/phone/phone-controls
 */
import { expect, type Page } from "@playwright/test";

const SIZES = { thumb: 44, floor: 24 } as const;

/**
 * Asserts every control on screen is large enough. The app's header is left
 * out: every page shares it, and the gate checks its menu button apart.
 */
export async function expectControlsFitAThumb(page: Page): Promise<void> {
  const tooSmall = await page.evaluate(({ thumb, floor }) => {
    const isDrawnAsButton = (element: Element): boolean => {
      const { backgroundColor, borderTopWidth } = getComputedStyle(element);
      return (
        backgroundColor !== "rgba(0, 0, 0, 0)" ||
        Number.parseFloat(borderTopWidth) > 0
      );
    };
    const controls = document.body.querySelectorAll(
      "button, select, textarea, summary, input, [role=button], a[href]"
    );
    return Array.from(controls).flatMap((control) => {
      if (control.closest("header") && !control.closest("main")) return [];
      if (!control.checkVisibility({ visibilityProperty: true })) return [];
      // A checkbox is pressed through its label.
      const target =
        (control.matches("input[type=checkbox], input[type=radio]") &&
          control.closest("label")) ||
        control;
      const { width, height } = target.getBoundingClientRect();
      // Shown to screen readers only, until it has the focus.
      if (width <= 1 || height <= 1) return [];

      const isLink = control.matches("a[href]:not([role=button])");
      if (isLink && getComputedStyle(control).display === "inline") return [];
      const isPrimary = !isLink || isDrawnAsButton(control);
      // The bars of a chart share its width: a high one is easy to press.
      const primaryWidth = height >= 2 * thumb ? floor : thumb;
      const isLargeEnough = isPrimary
        ? Math.round(width) >= primaryWidth && Math.round(height) >= thumb
        : Math.round(height) >= floor;
      if (isLargeEnough) return [];
      const name =
        control.getAttribute("aria-label") ??
        (control.textContent?.trim() || control.id || control.tagName);
      return [`${name}: ${Math.round(width)} × ${Math.round(height)}`];
    });
  }, SIZES);
  expect.soft(tooSmall, "controls too small for a thumb").toEqual([]);
}

/**
 * Asserts no text is cut by an ellipsis or runs out of its own box, where it
 * would lie over what stands beside it. A choice in a `select` and a field's
 * value are left out: the browser cuts them and shows them whole once open.
 */
export async function expectNoCutText(page: Page): Promise<void> {
  const cut = await page.evaluate(() =>
    Array.from(document.body.querySelectorAll("*")).flatMap((element) => {
      const text = Array.from(element.childNodes)
        .filter((node) => node.nodeType === Node.TEXT_NODE)
        .map((node) => node.textContent?.trim() ?? "")
        .join(" ")
        .trim();
      const { clientWidth, scrollWidth } = element;
      const isShown =
        text !== "" &&
        // One pixel wide: for screen readers only. Zero: an inline element.
        clientWidth > 1 &&
        element.checkVisibility({ visibilityProperty: true }) &&
        !element.matches("select, option, script, style");
      return isShown && scrollWidth > clientWidth + 1
        ? [`${text}: ${scrollWidth} px in ${clientWidth}`]
        : [];
    })
  );
  const width = page.viewportSize()?.width;
  expect.soft(cut, `text cut at ${width} px`).toEqual([]);
}
