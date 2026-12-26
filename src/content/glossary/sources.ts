/**
 * The pages the glossary's words are sourced from, besides the rules. Every
 * web page below was read on 2026-12-26.
 *
 * @module content/glossary/sources
 */
import { BRACKET_RULES_SOURCE } from "@/lib/constants/brackets";
import type { TermSource } from "@/lib/glossary/term";
import { METHODS_PATH } from "@/lib/methods/method";

/** Wizards' Commander page: what brackets and Game Changers are. */
export const COMMANDER_FORMAT: TermSource = {
  kind: "web",
  url: "https://magic.wizards.com/en/formats/commander",
  label: {
    en: "Wizards: the Commander format",
    fr: "Wizards : le format Commander",
  },
};

/** Wizards' current bracket text, the one `BRACKET_DEFINITIONS` follows. */
export const BRACKETS: TermSource = {
  kind: "web",
  url: BRACKET_RULES_SOURCE.url,
  label: {
    en: "Wizards: the current brackets",
    fr: "Wizards : les brackets actuels",
  },
};

/** The article of 2025-02-11 that defines mass land denial and cEDH; later ones do not. */
export const BRACKETS_LAUNCH: TermSource = {
  kind: "web",
  url: "https://magic.wizards.com/en/news/announcements/introducing-commander-brackets-beta",
  label: {
    en: "Wizards: the first brackets",
    fr: "Wizards : les premiers brackets",
  },
};

/** Wizards' banned lists, every format on one page. */
export const BANNED_LIST: TermSource = {
  kind: "web",
  url: "https://magic.wizards.com/en/banned-restricted-list",
  label: {
    en: "Wizards: the banned lists",
    fr: "Wizards : les listes de cartes bannies",
  },
};

/** What EDHREC divides by: the decks that could play the card. */
export const EDHREC_FAQ: TermSource = {
  kind: "web",
  url: "https://edhrec.com/faq",
  label: {
    en: "EDHREC: questions and answers",
    fr: "EDHREC : questions et réponses",
  },
};

/** How this site computes a figure a term is about. */
export function methodOf(
  id: string,
  label: { readonly en: string; readonly fr: string }
): TermSource {
  return { kind: "page", path: `${METHODS_PATH}#${id}`, label };
}

/** This site's page of the Game Changers and of the Commander banned list. */
export const CARD_LISTS: TermSource = {
  kind: "page",
  path: "/rules/game-changers",
  label: { en: "See the lists", fr: "Voir les listes" },
};
