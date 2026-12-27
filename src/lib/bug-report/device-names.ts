/**
 * The names of the browsers and systems `device-summary.ts` tells apart, written
 * alike in every language.
 *
 * Pure. A problem report and the list of sessions both show them.
 *
 * @module bug-report/device-names
 */
import type { DeviceSummary } from "./device-summary";

const BROWSER_NAMES: ReadonlyMap<string, string> = new Map<
  DeviceSummary["browser"],
  string
>([
  ["chrome", "Chrome"],
  ["edge", "Edge"],
  ["firefox", "Firefox"],
  ["safari", "Safari"],
  ["opera", "Opera"],
  ["samsung", "Samsung Internet"],
]);

const SYSTEM_NAMES: ReadonlyMap<string, string> = new Map<
  DeviceSummary["os"],
  string
>([
  ["windows", "Windows"],
  ["macos", "macOS"],
  ["linux", "Linux"],
  ["chromeos", "ChromeOS"],
  ["android", "Android"],
  ["ios", "iOS"],
]);

/** The browser's name, or null for one that was not recognised or not stored. */
export function browserName(family: string | null): string | null {
  return BROWSER_NAMES.get(family ?? "") ?? null;
}

/** The system's name, or null for one that was not recognised or not stored. */
export function systemName(family: string | null): string | null {
  return SYSTEM_NAMES.get(family ?? "") ?? null;
}
