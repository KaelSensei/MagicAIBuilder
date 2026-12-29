/**
 * The "What's this" panels dismissed in this browser: a guest's, and those of
 * an account whose server could not keep them (I-64 requirement 5.3).
 *
 * Site context, browser side. A browser that refuses its storage, as one may in
 * private browsing, holds no dismissal: the panel is simply shown.
 *
 * @module help/browser-panel-dismissals
 */
import { helpPanelsAmong, type HelpPanelId } from "./help-panels";

const STORAGE_KEY = "mab-help-panels";
const SEPARATOR = ",";

/** The panels dismissed here. */
export function readBrowserDismissals(): readonly HelpPanelId[] {
  try {
    const kept = localStorage.getItem(STORAGE_KEY) ?? "";
    return helpPanelsAmong(kept.split(SEPARATOR));
  } catch {
    return [];
  }
}

/** Keeps one more dismissal here, when the browser accepts it. */
export function keepBrowserDismissal(panel: HelpPanelId): void {
  try {
    const kept = new Set([...readBrowserDismissals(), panel]);
    localStorage.setItem(STORAGE_KEY, [...kept].join(SEPARATOR));
  } catch {
    // The panel is hidden until the page is left; it comes back at the next visit.
  }
}

/** Forgets every dismissal kept here. */
export function forgetBrowserDismissals(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Storage that cannot be read holds no dismissal either.
  }
}
