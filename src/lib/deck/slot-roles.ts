/**
 * The jobs a card does in a Commander deck, read from its Oracle text, each with the line that
 * gives it (I-76 slice 1, requirements 3.1 and 3.2).
 *
 * Deck analysis, pure. Nothing calls it yet: the completion of a deck (I-76 slice 5) will. The jobs
 * are the guide's (`docs/product/guides/commander-deckbuilding-by-bracket.md`, "The roles of a
 * Commander deck"). A card may do several. It is not `categorizeCard`, which files a card under one
 * heading and stays the builder's grouping.
 *
 * Wordings are read one line at a time, without reminder text, so a card whose job needs two lines
 * together, or an unusual wording, is missed. Lands get no role: the mana base owns them (I-58).
 * Win conditions and plan cards are I-65's route roles.
 *
 * @module deck/slot-roles
 */
import type { ScryfallCard } from "@/lib/scryfall/types";

/** Bump when a wording below changes, so a stored proposal names the definitions it used. */
export const SLOT_ROLES_VERSION = 1;

/** The jobs, in the order they are answered. */
export const SLOT_ROLES = [
  "ramp",
  "cardDraw",
  "targetedInteraction",
  "massInteraction",
  "protection",
  "tutor",
] as const;

export type SlotRole = (typeof SLOT_ROLES)[number];

/** The parts of a Scryfall card the roles read. */
export type RoleCard = Pick<
  ScryfallCard,
  "type_line" | "oracle_text" | "keywords"
> & {
  readonly card_faces?: readonly {
    readonly name?: string;
    readonly mana_cost?: string;
    readonly type_line?: string;
    readonly oracle_text?: string;
  }[];
};

/** One job and the line of the card that gives it, as printed. */
export interface SlotRoleMatch {
  readonly role: SlotRole;
  readonly line: string;
}

/** One line of rules text, in the form the wordings read. */
interface RulesLine {
  readonly printed: string;
  /** Lower case, without reminder text. */
  readonly text: string;
  readonly onPermanent: boolean;
}

const LAND_WORD = "(?:lands?|forest|plains|island|swamp|mountain)";
const PERMANENT_WORD =
  "(?:creature|permanent|artifact|enchantment|planeswalker|land)s?";
const SEVERAL = "(?:two|three|four|five|six|seven|x|that many)";

const LAND_SEARCH = new RegExp(
  String.raw`search your library for [^.]*\b${LAND_WORD}\b`
);
const DRAWS_SEVERAL = new RegExp(
  String.raw`\bdraws? (?:${SEVERAL} (?:additional )?cards|cards equal to)`
);
/** The player's own cards, or cards in a graveyard: helping them is not interaction. */
const OWN_OR_GRAVEYARD = /you control\b|you own\b|graveyard/;

const RAMP: readonly RegExp[] = [
  /\badds? (?:an additional )?(?:\{|(?:one|two|three|x) mana|an amount of)/,
  LAND_SEARCH,
  /play (?:an additional land|(?:two|three|any number of) additional lands)/,
  /put (?:a|up to \w+) (?:basic )?land cards? from your hand onto the battlefield/,
  /\bcreate [^.]*treasure tokens?/,
  /spells you cast[^.]* cost \{[^}]+\} less/,
];

const TARGETED: readonly RegExp[] = [
  /counter target [^.]*(?:spell|ability)/,
  new RegExp(
    String.raw`(?:destroy|exile) (?:up to \w+ )?(?:another |other )?target [^.]*\b${PERMANENT_WORD}`
  ),
  /return (?:up to \w+ )?(?:another |other )?target [^.]* to (?:its|their) owners?'s? hands?/,
  new RegExp(
    String.raw`target [^.]*\b${PERMANENT_WORD} shuffles it into their library`
  ),
  new RegExp(
    String.raw`put target [^.]*\b${PERMANENT_WORD} (?:on (?:the )?(?:top|bottom)|into its owner's library)`
  ),
  /(?:target (?:player|opponent)|each (?:other )?(?:player|opponent)) sacrifices (?:a|an|two) [^.]*(?:creature|permanent|planeswalker)/,
  /damage [^.]*(?:to|among) (?:any target|[^.]*target [^.]*(?:creature|planeswalker|permanent))/,
  /target creature gets [+-][\dx]+\/-/,
  /fights (?:up to one )?(?:another |other )?target creature/,
];

const MASS: readonly RegExp[] = [
  new RegExp(
    String.raw`(?:destroy|exile) (?:all|each) [^.]*\b(?:${PERMANENT_WORD}|graveyards)\b`
  ),
  /return (?:all|each) [^.]* to (?:its|their) owners?'s? hands?/,
  /damage to each [^.]*creature/,
  /-1\/-1 counters? on each creature/,
  /(?:(?:all|each)(?: other)? [^.]*creatures?|creatures (?:your opponents|you don't) control) gets? -/,
];

const PROTECTION: readonly RegExp[] = [
  /(?:you control|equipped creature|enchanted creature|\byou) (?:gains?|has|have) [^.]*(?:hexproof|indestructible|shroud|protection from|ward\b)/,
  /\b(?:that creature|it) gains [^.]*(?:hexproof|indestructible)/,
  /you control phases? out/,
  /opponents can't cast spells/,
  /spells you control can't be countered/,
];

/** Whether a line gives each role. */
const GIVES_ROLE: Readonly<Record<SlotRole, (line: RulesLine) => boolean>> = {
  ramp: ({ text }) => matchesAny(RAMP, text),
  cardDraw: givesCards,
  targetedInteraction: ({ text }) => matchesOpposing(TARGETED, text),
  massInteraction: ({ text }) => matchesOpposing(MASS, text),
  protection: ({ text }) => matchesAny(PROTECTION, text),
  tutor: ({ text }) =>
    /search your library for [^.]*\bcards?\b/.test(text) &&
    !LAND_SEARCH.test(text),
};

/**
 * The jobs a card does.
 *
 * @param card - a card as Scryfall sends it; both faces of a two-faced card are read, land faces
 *   excepted
 * @returns each job once, in the order of {@link SLOT_ROLES}, with the first line that gives it;
 *   empty for a land or a card no wording places
 */
export function slotRolesOf(card: RoleCard): readonly SlotRoleMatch[] {
  const lines = rulesLinesOf(card);
  const overloads = (card.keywords ?? []).includes("Overload");

  return SLOT_ROLES.flatMap((role) => {
    const line =
      lines.find(GIVES_ROLE[role]) ??
      // CR 702.96a: overload turns "target" into "each".
      (role === "massInteraction" && overloads
        ? lines.find(GIVES_ROLE.targetedInteraction)
        : undefined);
    return line === undefined ? [] : [{ role, line: line.printed }];
  });
}

function rulesLinesOf(card: RoleCard): readonly RulesLine[] {
  return (card.card_faces ?? [card])
    .map((face) => ({
      types: face.type_line ?? card.type_line,
      text: face.oracle_text ?? "",
    }))
    .filter(({ types }) => !types.includes("Land"))
    .flatMap(({ types, text }) =>
      text.split("\n").map((printed) => ({
        printed,
        text: printed.replace(/\([^()]*\)/g, "").toLowerCase(),
        onPermanent: !/Instant|Sorcery/.test(types),
      }))
    );
}

/**
 * Whether a line leaves the player with more cards than it took: several at once, one from a
 * permanent, or cards exiled to be played. One card from a spell only replaces it, and cards drawn
 * then discarded or put back are not kept, as the Command Zone's definition has it.
 */
function givesCards({ text, onPermanent }: RulesLine): boolean {
  if (/\bdiscards?\b|put [^.]*cards? from your hand on/.test(text))
    return false;
  return (
    DRAWS_SEVERAL.test(text) ||
    (onPermanent && /\bdraw a card\b/.test(text)) ||
    /exile the top [^.]*of your library.*(?:may (?:play|cast)|into your hand)/.test(
      text
    )
  );
}

function matchesAny(wordings: readonly RegExp[], text: string): boolean {
  return wordings.some((wording) => wording.test(text));
}

/** A wording found in the line, whose own match names neither your cards nor a graveyard card. */
function matchesOpposing(wordings: readonly RegExp[], text: string): boolean {
  return wordings.some((wording) => {
    const found = wording.exec(text)?.[0];
    if (found === undefined) return false;
    const end = text.indexOf(found) + found.length;
    const clause = `${found}${/^[^.,]*/.exec(text.slice(end))?.[0] ?? ""}`;
    return !OWN_OR_GRAVEYARD.test(clause);
  });
}
