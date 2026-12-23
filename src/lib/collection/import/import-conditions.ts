/**
 * Reads the condition an app writes as one of the collection's five.
 *
 * Collection context, domain: pure. The apps grade on different scales, so one
 * word does not mean one grade: Moxfield's and Deckbox's "Played" is the third
 * of six grades, ManaBox's "played" the sixth of seven. The preview says how
 * each word was read, because the seven-grade scale cannot be kept whole.
 *
 * The words were read on 2026-12-23 in the real exports of `fixtures/` and, for
 * the grades those lack, in the format notes of their source
 * (https://github.com/StepKie/MtgCsvHelper/blob/e8488c7c982bf4663d62e184cf23e34ce11e7b34/MtgCsvHelper.BlazorWebAssembly/wwwroot/appsettings.json).
 *
 * @module collection/import/import-conditions
 */
import type { CardCondition } from "@/lib/collection/types";
import type { ImportSource } from "./import-file";

type ConditionWords = ReadonlyMap<string, CardCondition>;

/** The short codes and their full names, which every app but ManaBox shares. */
const COMMON_WORDS: ConditionWords = new Map([
  ["nm", "NM"],
  ["near mint", "NM"],
  ["m", "NM"],
  ["mint", "NM"],
  ["lp", "LP"],
  ["lightly played", "LP"],
  ["good (lightly played)", "LP"],
  ["mp", "MP"],
  ["moderately played", "MP"],
  ["played", "MP"],
  ["hp", "HP"],
  ["heavily played", "HP"],
  ["dmg", "DMG"],
  ["dm", "DMG"],
  ["d", "DMG"],
  ["damaged", "DMG"],
  ["poor", "DMG"],
]);

/**
 * ManaBox's seven grades, best first, on the collection's five. ManaBox itself
 * writes Moxfield's LP as `excellent` (the same collection exported by both, in
 * `fixtures/`), which leaves `good` and `light_played` between LP and HP.
 */
const MANABOX_WORDS: ConditionWords = new Map([
  ["mint", "NM"],
  ["near mint", "NM"],
  ["excellent", "LP"],
  ["good", "MP"],
  ["light played", "MP"],
  ["played", "HP"],
  ["poor", "DMG"],
]);

/**
 * @param written - the condition as the file writes it
 * @param source - the app that wrote the file, which decides the scale
 * @returns the collection's condition, or null for a word it does not know
 */
export function readCondition(
  written: string,
  source: ImportSource
): CardCondition | null {
  const words = source === "manabox" ? MANABOX_WORDS : COMMON_WORDS;
  return words.get(written.toLowerCase().replaceAll("_", " ")) ?? null;
}
