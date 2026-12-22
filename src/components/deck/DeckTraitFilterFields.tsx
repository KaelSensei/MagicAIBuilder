"use client";
/**
 * The trait filter of the deck library page: the colours of a deck's identity,
 * how they are compared, and the deck's bracket (I-01, the library filter line of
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
import type { ReactNode } from "react";
import { ManaSymbol } from "@/components/card/ManaSymbol";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { COLOR_MATCHES } from "@/lib/community/deck-search-query";
import { BRACKET_LEVELS } from "@/lib/constants/brackets";
import {
  withBracketToggled,
  withColorlessToggled,
  withColorToggled,
  type DeckTraitFilter,
} from "@/lib/deck/deck-trait-filter";
import { FIVE_COLORS, type COLOR_SYMBOLS } from "@/lib/mana/colors";
import { FilterToggle } from "./FilterToggle";

/** What the page hands the fields. */
export interface DeckTraitFilterFieldsProps {
  readonly filter: DeckTraitFilter;
  /** Called with the whole new filter on every choice. */
  readonly onChange: (filter: DeckTraitFilter) => void;
}

/**
 * The colour toggles, with the way they are compared once one is chosen, then
 * the bracket toggles.
 *
 * @param props - the filter and its change handler
 */
export function DeckTraitFilterFields({
  filter,
  onChange,
}: DeckTraitFilterFieldsProps) {
  return (
    <div className="flex flex-col gap-5">
      <ColorIdentityField
        value={filter.colorIdentity}
        onChange={(colorIdentity) => onChange({ ...filter, colorIdentity })}
      />
      <BracketField
        value={filter.brackets}
        onChange={(brackets) => onChange({ ...filter, brackets })}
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
      <ToggleGroup label={t("colorIdentity")}>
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
      </ToggleGroup>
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
    <ToggleGroup label={t("home.traitFilter.bracket")}>
      {BRACKET_LEVELS.map((level) => (
        <FilterToggle
          key={level}
          pressed={value.includes(level)}
          onPress={() => onChange(withBracketToggled(value, level))}
        >
          {`${level} ${t(`bracket.name.${level}`)}`}
        </FilterToggle>
      ))}
    </ToggleGroup>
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

/** A named group of toggles, in the style of the card filter's fields. */
function ToggleGroup({
  label,
  children,
}: {
  readonly label: string;
  readonly children: ReactNode;
}) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 text-xs font-medium text-[var(--text-secondary)]">
        {label}
      </legend>
      <div className="flex flex-wrap gap-2">{children}</div>
    </fieldset>
  );
}
