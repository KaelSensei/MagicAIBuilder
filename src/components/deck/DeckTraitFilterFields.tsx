"use client";
/**
 * The trait filter of the deck library page: a deck's commander, the colours of
 * its identity and how they are compared, its bracket, and when it was last
 * edited (I-01, the library filter line of
 * `docs/product/specs/i01-deck-editor-workflow.md`).
 *
 * Deck-building context, UI. Controlled: the page owns the filter and applies
 * it (`filterDecksByTraits`). Each colour is a word beside its mana symbol, so
 * colour is never the only signal (WCAG 2.2, 1.4.1); each bracket is its number
 * and its official name.
 *
 * @module components/deck/DeckTraitFilterFields
 */
import { useTranslations } from "next-intl";
import { ManaSymbol } from "@/components/card/ManaSymbol";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { COLOR_MATCHES } from "@/lib/community/deck-search-query";
import { BRACKET_LEVELS } from "@/lib/constants/brackets";
import { EDITED_RANGES } from "@/lib/deck/deck-edited-range";
import {
  withBracketToggled,
  withColorlessToggled,
  withColorToggled,
  type DeckTraitFilter,
} from "@/lib/deck/deck-trait-filter";
import type { Deck } from "@/lib/deck/types";
import { FIVE_COLORS, type COLOR_SYMBOLS } from "@/lib/mana/colors";
import { CommanderFilterField } from "./CommanderFilterField";
import { FilterToggle, FilterToggleGroup } from "./FilterToggle";

/** What the page hands the fields. */
export interface DeckTraitFilterFieldsProps {
  /** The player's whole library, whose commanders are offered. */
  readonly decks: readonly Deck[];
  readonly filter: DeckTraitFilter;
  /** Called with the whole new filter on every choice. */
  readonly onChange: (filter: DeckTraitFilter) => void;
}

/**
 * The commanders of the library, the colour toggles, with the way they are
 * compared once one is chosen, the bracket toggles, then the last edit.
 *
 * @param props - the library, the filter and its change handler
 */
export function DeckTraitFilterFields({
  decks,
  filter,
  onChange,
}: DeckTraitFilterFieldsProps) {
  return (
    <div className="flex flex-col gap-5">
      <CommanderFilterField
        decks={decks}
        value={filter.commanders}
        onChange={(commanders) => onChange({ ...filter, commanders })}
      />
      <ColorIdentityField
        value={filter.colorIdentity}
        onChange={(colorIdentity) => onChange({ ...filter, colorIdentity })}
      />
      <BracketField
        value={filter.brackets}
        onChange={(brackets) => onChange({ ...filter, brackets })}
      />
      <EditedField
        value={filter.edited}
        onChange={(edited) => onChange({ ...filter, edited })}
      />
    </div>
  );
}

interface ColorIdentityFieldProps {
  readonly value: DeckTraitFilter["colorIdentity"];
  readonly onChange: (value: DeckTraitFilter["colorIdentity"]) => void;
}

/**
 * The five colours and "Colorless". The comparison shows only beside a chosen
 * colour: it means nothing without one, nor for a colourless deck, which is
 * compared one way only (`withColorlessToggled`).
 */
function ColorIdentityField({ value, onChange }: ColorIdentityFieldProps) {
  const t = useTranslations("deck.home.traitFilter");
  const colors = value?.colors ?? [];

  return (
    <div className="flex flex-col gap-2">
      <FilterToggleGroup label={t("colorIdentity")}>
        {FIVE_COLORS.map((color) => (
          <FilterToggle
            key={color}
            pressed={colors.includes(color)}
            onPress={() => onChange(withColorToggled(value, color))}
          >
            <ColorName color={color} />
          </FilterToggle>
        ))}
        <FilterToggle
          pressed={value !== null && colors.length === 0}
          onPress={() => onChange(withColorlessToggled(value))}
        >
          <ColorName color="C" />
        </FilterToggle>
      </FilterToggleGroup>
      {value !== null && colors.length > 0 && (
        <SegmentedControl
          aria-label={t("colorMatch")}
          size="touch"
          className="self-start border border-[var(--line)]"
          options={COLOR_MATCHES.map((match) => ({
            value: match,
            label: t(`matches.${match}`),
          }))}
          value={value.match}
          onChange={(match) => onChange({ ...value, match })}
        />
      )}
    </div>
  );
}

interface BracketFieldProps {
  readonly value: DeckTraitFilter["brackets"];
  readonly onChange: (value: DeckTraitFilter["brackets"]) => void;
}

/** The five official brackets; a deck passes in any of the pressed ones. */
function BracketField({ value, onChange }: BracketFieldProps) {
  const t = useTranslations("deck");
  return (
    <FilterToggleGroup label={t("home.traitFilter.bracket")}>
      {BRACKET_LEVELS.map((level) => (
        <FilterToggle
          key={level}
          pressed={value.includes(level)}
          onPress={() => onChange(withBracketToggled(value, level))}
        >
          {level} {t(`bracket.name.${level}`)}
        </FilterToggle>
      ))}
    </FilterToggleGroup>
  );
}

interface EditedFieldProps {
  readonly value: DeckTraitFilter["edited"];
  readonly onChange: (value: DeckTraitFilter["edited"]) => void;
}

/** The ranges of last edits, one at a time; a second press lifts the range. */
function EditedField({ value, onChange }: EditedFieldProps) {
  const t = useTranslations("deck.home.traitFilter");
  return (
    <FilterToggleGroup label={t("edited")}>
      {EDITED_RANGES.map((range) => (
        <FilterToggle
          key={range}
          pressed={value === range}
          onPress={() => onChange(value === range ? null : range)}
        >
          {t(`editedRanges.${range}`)}
        </FilterToggle>
      ))}
    </FilterToggleGroup>
  );
}

/** A colour's mana symbol, hidden from screen readers, and its name. */
function ColorName({
  color,
}: {
  readonly color: (typeof COLOR_SYMBOLS)[number];
}) {
  const colorNames = useTranslations("deck.stats.color");
  return (
    <>
      <span aria-hidden="true" className="inline-flex">
        <ManaSymbol token={{ kind: "color", color }} />
      </span>
      {colorNames(color)}
    </>
  );
}
