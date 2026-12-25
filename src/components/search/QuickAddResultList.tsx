"use client";
/**
 * The quick-add palette's list: one listbox with the cards, then the player's
 * decks, then the builder's commands that match the line, each in a labelled
 * group.
 *
 * Card catalog, quick add (I-37 slices 11.4, 22 and 23). A card's row shows its
 * name, mana cost, type and Scryfall's dollar and euro amounts (I-96); a
 * missing amount is named as missing, not shown as zero, and the source is said
 * once, under the list. The cards scroll in the room the other groups leave, so
 * a deck is in sight under a long list of cards; with many of each, the whole
 * list scrolls. A command that cannot act says why under its name.
 *
 * The three ARIA roles stand for no native element here: a `<select>` cannot
 * hold a mana cost, cannot show groups that scroll apart, and would take
 * the focus from the field, which the combobox pattern keeps there
 * (https://www.w3.org/WAI/ARIA/apg/patterns/combobox/, read 2026-12-24).
 *
 * @module search/QuickAddResultList
 */
/* eslint-disable jsx-a11y/prefer-tag-over-role -- the combobox's listbox, see the module header */
import { useId, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ManaCostDisplay } from "@/components/card/ManaSymbol";
import { scryfallAmounts } from "@/components/card/scryfall-amounts";
import { QuickAddCommandCells } from "@/components/search/QuickAddCommandCells";
import { quickAddOptionId } from "@/components/search/useQuickAddPalette";
import { cn } from "@/components/ui/utils";
import type { QuickAddOption } from "@/lib/search/quick-add-options";
import type { ScryfallCard } from "@/lib/scryfall/types";

interface QuickAddResultListProps {
  readonly listId: string;
  readonly options: readonly QuickAddOption[];
  /** The highlighted option's key; undefined when none is. */
  readonly activeKey: string | undefined;
  readonly onChoose: (option: QuickAddOption) => void;
}

/** Two rows of cards stay in sight whatever comes under them. */
const CARDS_THAT_SCROLL = "min-h-28 overflow-y-auto";

/**
 * The compact result list.
 *
 * @param props - The options, which one is highlighted, and the press action
 * @returns The listbox, or null when there is nothing to list
 */
export function QuickAddResultList({
  listId,
  options,
  activeKey,
  onChoose,
}: QuickAddResultListProps) {
  const t = useTranslations("search");
  if (options.length === 0) return null;

  const rowsOf = (kind: QuickAddOption["kind"]) =>
    options
      .filter((option) => option.kind === kind)
      .map((option) => (
        <OptionRow
          key={option.key}
          option={option}
          active={option.key === activeKey}
          onChoose={onChoose}
        />
      ));
  const cards = rowsOf("card");
  const decks = rowsOf("deck");
  const commands = rowsOf("command");

  return (
    <>
      <div
        id={listId}
        role="listbox"
        aria-label={t("quickAdd.title")}
        className="flex max-h-80 flex-col overflow-y-auto"
      >
        {cards.length > 0 && (
          <OptionGroup
            label={t("quickAdd.cardsGroup")}
            className={cards.length > 2 ? CARDS_THAT_SCROLL : "shrink-0"}
          >
            {cards}
          </OptionGroup>
        )}
        {decks.length > 0 && (
          <OptionGroup label={t("quickAdd.decksGroup")} className="shrink-0">
            {decks}
          </OptionGroup>
        )}
        {commands.length > 0 && (
          <OptionGroup label={t("quickAdd.commandsGroup")} className="shrink-0">
            {commands}
          </OptionGroup>
        )}
      </div>
      {cards.length > 0 && (
        <p className="text-xs text-[var(--text-secondary)]">
          {t("quickAdd.pricesSource")}
        </p>
      )}
      {decks.length + commands.length > 0 && (
        <p className="text-xs text-[var(--text-secondary)] [@media(pointer:coarse)]:hidden">
          {t(
            commands.length > 0 ? "quickAdd.commandsHint" : "quickAdd.decksHint"
          )}
        </p>
      )}
    </>
  );
}

/** A group of options under its visible label, which also names it. */
function OptionGroup(props: {
  readonly label: string;
  readonly className: string;
  readonly children: ReactNode;
}) {
  const labelId = useId();
  return (
    <div role="group" aria-labelledby={labelId} className={props.className}>
      <div
        id={labelId}
        className="px-4 py-1 text-xs font-medium text-[var(--text-secondary)]"
      >
        {props.label}
      </div>
      {props.children}
    </div>
  );
}

/** One option; the field keeps the focus, so the row leaves the tab order. */
function OptionRow({
  option,
  active,
  onChoose,
}: {
  readonly option: QuickAddOption;
  readonly active: boolean;
  readonly onChoose: (option: QuickAddOption) => void;
}) {
  return (
    <button
      type="button"
      role="option"
      id={quickAddOptionId(option)}
      tabIndex={-1}
      aria-selected={active}
      aria-disabled={isUnavailable(option) || undefined}
      className={cn(
        "flex w-full items-center gap-3 px-4 py-2 text-left [@media(pointer:coarse)]:min-h-11",
        active ? "bg-[var(--accent-soft)]" : "hover:bg-[var(--surface-hover)]"
      )}
      onClick={() => onChoose(option)}
    >
      <OptionCells option={option} />
    </button>
  );
}

/** Whether the option is a command that cannot act now. */
function isUnavailable(option: QuickAddOption): boolean {
  return option.kind === "command" && option.command.unavailable !== null;
}

/** What a row shows, by the kind of its option. */
function OptionCells({ option }: { readonly option: QuickAddOption }) {
  switch (option.kind) {
    case "card":
      return <CardCells card={option.card} />;
    case "deck":
      return <DeckCells name={option.deck.name} />;
    case "command":
      return <QuickAddCommandCells command={option.command} />;
  }
  const _exhaustive: never = option;
  return _exhaustive;
}

const NAME_CELL = "min-w-0 flex-1 truncate text-sm text-[var(--text-primary)]";

/** The card's name, mana cost, type and prices, one line per currency. */
function CardCells({ card }: { readonly card: ScryfallCard }) {
  const t = useTranslations("search");
  const locale = useLocale();
  return (
    <>
      <span className={NAME_CELL}>{card.name}</span>
      <ManaCostDisplay manaCost={card.mana_cost ?? ""} />
      <span className="hidden max-w-40 truncate text-xs text-[var(--text-secondary)] sm:inline">
        {card.type_line}
      </span>
      <span className="shrink-0 text-right text-xs text-[var(--text-secondary)]">
        {scryfallAmounts(card, locale).map(({ currency, text }) => (
          <span key={currency} className="block">
            {text ?? t("quickAdd.noAmount", { currency })}
          </span>
        ))}
      </span>
    </>
  );
}

/** The deck's name, and that a press opens it rather than adds it. */
function DeckCells({ name }: { readonly name: string }) {
  const t = useTranslations("search");
  return (
    <>
      <span className={NAME_CELL}>{name}</span>
      <span className="shrink-0 text-xs text-[var(--text-secondary)]">
        {t("quickAdd.openDeck")}
      </span>
    </>
  );
}
