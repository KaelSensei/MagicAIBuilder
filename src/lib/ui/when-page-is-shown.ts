/**
 * Waits for the page the server sent to be on screen (I-71 slice 7).
 *
 * A route with a `loading.tsx` streams its content after its loading screen,
 * and React holds that content back for up to 300 ms so the two do not flash
 * past. When a context above the content changes in that moment, React gives up
 * on the HTML it received, a transition included, and builds the page again:
 * images and focus are lost, and a press made in between does nothing. Whatever
 * changes such a context as the page starts goes through here first.
 *
 * @module lib/ui/when-page-is-shown
 */

/**
 * The placeholder React leaves in the document for each streamed part that is
 * not on screen yet, and removes as it shows the part or gives up on it
 * (react-dom 19.2, `writeStartPendingSuspenseBoundary`, read on 2026-12-25).
 */
const PART_STILL_TO_COME = 'template[id^="B:"]';

function isPageShown(): boolean {
  return document.querySelector(PART_STILL_TO_COME) === null;
}

/**
 * Calls `run` once every streamed part of the page is on screen: at once, when
 * none is on its way. Browser only.
 *
 * @param run - called at most once
 * @returns cancels the call, if it has not been made
 */
export function whenPageIsShown(run: () => void): () => void {
  if (isPageShown()) {
    run();
    return () => undefined;
  }
  const observer = new MutationObserver(() => {
    if (!isPageShown()) return;
    observer.disconnect();
    run();
  });
  observer.observe(document.documentElement, {
    childList: true,
    subtree: true,
  });
  return () => observer.disconnect();
}
