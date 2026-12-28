/**
 * Which builds a change of the main build moved, and how: their bracket estimate, their legality,
 * or the changes they have to review (I-55 4.5).
 *
 * Deck building, pure: computed in the browser from the main build before and after, right after it
 * was saved. It reads nothing from Scryfall or Commander Spellbook, so the estimate is the one
 * without combos, and the legality covers what the deck's own cards tell (the banned list, the
 * colour identity, the command zone); the list of builds has the whole of both.
 *
 * Not responsible for: the words of the notice (`use-main-change-notice.ts`).
 *
 * @module deck/builds/main-change-notice
 */
import { parseBracketLevel, type BracketLevel } from "@/lib/constants/brackets";
import type { DeckFormat } from "@/lib/deck/formats";
import type { DeckLegalityCheck } from "@/lib/deck/legality-report";
import { commandCardPayload, addCardPayload } from "@/lib/deck/store-factories";
import { targetMismatch } from "@/lib/deck/target-mismatch";
import type { Deck } from "@/lib/deck/types";
import {
  bracketEstimate,
  judgedCards,
  legalityMarkOf,
  playedDeckOf,
  problemsOf,
} from "./build-figures";
import { buildCardOf, type BuildCard } from "./build-rows";
import { buildView, cardsOfView } from "./build-view";
import type { DeckBuildCards } from "./deck-build-cards";

/** A figure before and after the change of the main build. */
export interface Moved<Value> {
  readonly before: Value;
  readonly after: Value;
}

/** What a change of the main build did to one build; null for what did not move. */
export interface MovedBuild {
  readonly id: string;
  readonly name: string;
  readonly estimate: Moved<BracketLevel> | null;
  /** The Game Changers it holds now and did not before; only told with the estimate. */
  readonly gameChangers: readonly string[];
  /** Its target bracket, when the estimate went up above it. */
  readonly passedTarget: BracketLevel | null;
  /** Cards that break a rule of the format. */
  readonly illegal: Moved<number> | null;
  /** Changes that wait for the player's choice. */
  readonly held: Moved<number> | null;
  /** Whether the player has something to look at, and not only good news. */
  readonly needsAttention: boolean;
}

/** The main build's change, and the builds that follow it. */
export interface MainChange extends Moved<readonly BuildCard[]> {
  readonly format: DeckFormat;
  readonly builds: DeckBuildCards["builds"];
}

/** The main build's cards, from the deck on screen. */
export function mainCardsOf({
  commander,
  partner,
  companion,
  cards,
}: Deck): readonly BuildCard[] {
  return [
    ...(commander ? [commandCardPayload(commander, "commander")] : []),
    ...(partner ? [commandCardPayload(partner, "partner")] : []),
    ...(companion ? [commandCardPayload(companion, "companion")] : []),
    ...cards.map(addCardPayload),
  ].map(buildCardOf);
}

/** @returns the builds that moved, in their own order; none in most changes */
export const movedBuilds = ({
  format,
  before,
  after,
  builds,
}: MainChange): readonly MovedBuild[] =>
  builds.flatMap(({ id, name, targetBracket, changes }) => {
    const was = figuresOn(before, changes, format);
    const is = figuresOn(after, changes, format);
    const estimate =
      was.estimate && is.estimate ? moved(was.estimate, is.estimate) : null;
    const illegal = moved(was.illegal, is.illegal);
    const held = moved(was.held, is.held);
    if (!estimate && !illegal && !held) return [];
    const mismatch =
      estimate &&
      estimate.after > estimate.before &&
      targetMismatch(estimate.after, parseBracketLevel(targetBracket));
    return [
      {
        id,
        name,
        estimate,
        gameChangers: estimate
          ? is.gameChangers.filter((card) => !was.gameChangers.includes(card))
          : [],
        passedTarget: mismatch ? mismatch.target : null,
        illegal,
        held,
        needsAttention: Boolean(mismatch) || isWorse(illegal) || isWorse(held),
      },
    ];
  });

const moved = <Value>(before: Value, after: Value): Moved<Value> | null =>
  before === after ? null : { before, after };

const isWorse = (figure: Moved<number> | null): boolean =>
  figure !== null && figure.after > figure.before;

/** No verdict is asked: only the problems the deck's own cards show are counted. */
const NOT_ASKED: DeckLegalityCheck = { status: "off" };

function figuresOn(
  main: readonly BuildCard[],
  changes: DeckBuildCards["builds"][number]["changes"],
  format: DeckFormat
) {
  const view = buildView({ main, changes });
  const deck = playedDeckOf(cardsOfView(view), format);
  const legality = legalityMarkOf(NOT_ASKED, problemsOf(deck, NOT_ASKED));
  return {
    estimate: bracketEstimate(deck),
    gameChangers: judgedCards(deck).flatMap(({ name, isGameChanger }) =>
      isGameChanger ? [name] : []
    ),
    illegal: legality.kind === "illegal" ? legality.count : 0,
    held: view.held.length,
  };
}
