/**
 * The pages the methods are sourced from, besides the rules and the glossary's
 * own sources. Karsten's articles were read on 2026-11-10 (I-58) and the other
 * pages on 2026-12-26.
 *
 * @module content/methods/sources
 */
import { MANA_BASE_SOURCE_URLS } from "@/lib/deck/mana-base-check";
import { GLOSSARY_PATH, type TermSource } from "@/lib/glossary/term";

/** Where the two-card combos of the bracket estimate come from. */
export const COMMANDER_SPELLBOOK: TermSource = {
  kind: "web",
  url: "https://commanderspellbook.com/about/",
  label: { en: "Commander Spellbook", fr: "Commander Spellbook" },
};

/** The formula and its own author's reservations. */
export const KARSTEN_LAND_COUNT: TermSource = {
  kind: "web",
  url: MANA_BASE_SOURCE_URLS.landCount,
  label: {
    en: "Frank Karsten: how many lands",
    fr: "Frank Karsten : combien de terrains",
  },
};

/** The table of sources by mana cost. */
export const KARSTEN_SOURCES: TermSource = {
  kind: "web",
  url: MANA_BASE_SOURCE_URLS.sourceCounts,
  label: {
    en: "Frank Karsten: how many colored sources",
    fr: "Frank Karsten : combien de sources de couleur",
  },
};

/** Karsten's Commander article, which sets cEDH apart. */
export const KARSTEN_COMMANDER: TermSource = {
  kind: "web",
  url: MANA_BASE_SOURCE_URLS.ruleOfThumb,
  label: {
    en: "Frank Karsten: Commander mana curves",
    fr: "Frank Karsten : les courbes de mana en Commander",
  },
};

/** E. B. Wilson, "Probable Inference…", JASA 22 (1927), 209–212: the likely range. */
export const WILSON_INTERVAL: TermSource = {
  kind: "web",
  url: "https://doi.org/10.1080/01621459.1927.10502953",
  label: {
    en: "E. B. Wilson: the likely range (1927)",
    fr: "E. B. Wilson : la fourchette probable (1927)",
  },
};

/** What a word of a method means, in the glossary. */
export function glossaryTerm(
  id: string,
  name: { readonly en: string; readonly fr: string }
): TermSource {
  return {
    kind: "page",
    path: `${GLOSSARY_PATH}#${id}`,
    label: { en: `Glossary: ${name.en}`, fr: `Glossaire : ${name.fr}` },
  };
}
