/**
 * The moment between a streamed part's arrival and its display. When a page
 * shows a loading screen first, React's server HTML holds the finished content
 * back for up to 300 ms, and marks the place `$~` meanwhile. jsdom receives no
 * stream, so these helpers write that moment by hand, in the form React 19.2
 * gives it (`completeBoundary` in react-dom's Fizz inline scripts, read on
 * 2026-12-25).
 *
 * @module test/held-back-html
 */

/** React's mark for a part that has arrived and waits to be shown. */
const WAITING = "$~";
/** React's mark for a part that is shown. */
const SHOWN = "$";

/**
 * Takes one Suspense part out of server HTML and leaves its loading screen.
 *
 * @param serverHtml - the page's HTML, which must contain the part, shown
 * @param part - the part's HTML, one element
 * @param fallback - the HTML of its loading screen
 * @returns the page's HTML while the part waits, and the part's element
 */
export function holdBackPart(
  serverHtml: string,
  part: string,
  fallback: string
): { readonly html: string; readonly held: Element } {
  const shown = `<!--${SHOWN}-->${part}<!--/$-->`;
  const holder = document.createElement("div");
  holder.innerHTML = part;
  const held = holder.firstElementChild;
  if (!serverHtml.includes(shown) || !held)
    throw new Error(`The server HTML does not show ${part}`);
  const waiting = `<!--${WAITING}--><template id="B:0"></template>${fallback}<!--/$-->`;
  return { html: serverHtml.replace(shown, waiting), held };
}

/**
 * Shows the part in place of its loading screen and tells React, as the
 * browser does. Without a waiting place, because React has already built the
 * part again, it changes nothing.
 *
 * @param container - the hydrated page
 * @param held - the element from {@link holdBackPart}
 */
export function showHeldPart(container: Element, held: Element): void {
  const comments = document.createTreeWalker(
    container,
    NodeFilter.SHOW_COMMENT
  );
  while (comments.nextNode()) {
    const mark = comments.currentNode;
    if (!(mark instanceof Comment) || mark.data !== WAITING) continue;
    while (mark.nextSibling && !(mark.nextSibling instanceof Comment))
      mark.nextSibling.remove();
    mark.after(held);
    mark.data = SHOWN;
    const hydrate: unknown = Reflect.get(mark, "_reactRetry");
    if (typeof hydrate === "function") hydrate();
    return;
  }
}
