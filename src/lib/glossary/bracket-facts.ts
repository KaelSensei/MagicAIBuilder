/**
 * What the glossary quotes about the official brackets: their names and
 * limits, read from `BRACKET_DEFINITIONS`, so that no definition types a
 * number again (I-64 requirement 2.4).
 *
 * Site context, pure.
 *
 * @module glossary/bracket-facts
 */
import type { useTranslations } from "next-intl";
import type { SupportedLocale } from "@/i18n/routing";
import {
  BRACKET_DEFINITIONS,
  BRACKET_LEVELS,
  type BracketDefinition,
  type BracketLevel,
} from "@/lib/constants/brackets";

/** The translators the facts are worded with, both in the locale asked for. */
export interface BracketWords {
  /** The bracket names, `deck.bracket`. */
  readonly bracket: ReturnType<typeof useTranslations<"deck.bracket">>;
  /** The glossary's own words, `glossary.brackets`. */
  readonly glossary: ReturnType<typeof useTranslations<"glossary.brackets">>;
}

/** The official brackets whose definition satisfies `restricts`. */
function levelsWhere(
  restricts: (definition: BracketDefinition) => boolean
): readonly BracketLevel[] {
  return BRACKET_LEVELS.filter((level) =>
    restricts(BRACKET_DEFINITIONS[level])
  );
}

/** The brackets that share each Game Changer limit, lowest bracket first. */
function levelsByGameChangerLimit(): ReadonlyMap<
  number,
  readonly BracketLevel[]
> {
  const limits = new Map<number, readonly BracketLevel[]>();
  for (const level of BRACKET_LEVELS) {
    const { maxGameChangers } = BRACKET_DEFINITIONS[level];
    limits.set(maxGameChangers, [
      ...(limits.get(maxGameChangers) ?? []),
      level,
    ]);
  }
  return limits;
}

/**
 * The `{fact}`s a definition may quote, worded in one language.
 *
 * @returns the text of each fact, by the name a definition gives it
 */
export function bracketFacts(locale: SupportedLocale, words: BracketWords) {
  const list = new Intl.ListFormat(locale, { type: "conjunction" });
  const brackets = (levels: readonly BracketLevel[]) =>
    words.glossary("levels", {
      count: levels.length,
      levels: list.format(levels.map(String)),
    });
  const gameChangerLimits = [...levelsByGameChangerLimit()].map(
    ([max, levels]) =>
      Number.isFinite(max)
        ? words.glossary("limited", { max, brackets: brackets(levels) })
        : words.glossary("unlimited", { brackets: brackets(levels) })
  );

  return {
    bracketCount: String(BRACKET_LEVELS.length),
    bracketNames: BRACKET_LEVELS.map((level) => {
      const name = words.bracket(`name.${level}`);
      return `${level} ${name}`;
    }).join(", "),
    gameChangerLimits: gameChangerLimits.join(", "),
    comboFreeBrackets: brackets(
      levelsWhere(({ twoCardCombos }) => twoCardCombos === "none")
    ),
    landDenialFreeBrackets: brackets(
      levelsWhere(({ massLandDenial }) => massLandDenial === "none")
    ),
    oneExtraTurnBrackets: brackets(
      levelsWhere(({ extraTurns }) => extraTurns === "noMultiple")
    ),
    unrestrictedBrackets: brackets(
      levelsWhere(({ maxGameChangers }) => !Number.isFinite(maxGameChangers))
    ),
  } as const;
}
