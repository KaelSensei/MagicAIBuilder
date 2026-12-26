"use client";
/**
 * The editing controls of a deck card row in the editor's list view.
 *
 * Deck-building context. `CardListItem` draws the row; this module holds the
 * controls that change the card through the deck store, so the row stays a
 * layout of badges and buttons. The controls act on the active deck, as every
 * store action does.
 *
 * These controls were orphaned: `CardNoteInline` was never mounted, because
 * `CardListItem` ignored its `showNotes` prop (since #156), and the quantity
 * stepper, "set as commander" and "change printing" went when 95c93075 (#163)
 * rewrote the row for double-faced cards.
 *
 * @module card/CardRowActions
 */
import { Crown, Image as ImageIcon, Minus, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { CardNoteInline } from "@/components/card/CardNoteInline";
import { CardRowMoreMenu } from "@/components/card/CardRowMoreMenu";
import { useLocalizedDeckName } from "@/components/card/LocalizedDeckTextContext";
import { PrintingSelectorModalSlot } from "@/components/card/PrintingSelectorModalSlot";
import {
  DIMMED_ROW_ICON_BUTTON_CLASS,
  ROW_ICON_BUTTON_CLASS,
} from "@/components/card/row-icon-button";
import { cn } from "@/components/ui/utils";
import { isCommanderEligible } from "@/lib/deck/commander-eligibility";
import { commandZoneExceptions } from "@/lib/deck/color-identity";
import { getFormatConfig } from "@/lib/deck/formats";
import { deckCopyLimit } from "@/lib/deck/multiples";
import { useDeckStore } from "@/lib/deck/store";
import type { DeckCard } from "@/lib/deck/types";
import type { ScryfallCard } from "@/lib/scryfall/types";

/**
 * A dimmed row icon button in the accent colour under the pointer: "Change
 * printing", and a − or + the deck accepts.
 */
const ACCENT_ROW_ICON_BUTTON_CLASS = cn(
  DIMMED_ROW_ICON_BUTTON_CLASS,
  "hover:text-[var(--accent-text)]"
);

/**
 * A − or + the deck refuses: a row icon button kept faint under a hovered row
 * and on screens without hover alike, so the stepper keeps its shape there and
 * shows which way the count cannot go.
 */
const STEP_BUTTON_DISABLED_CLASS = cn(
  ROW_ICON_BUTTON_CLASS,
  "group-hover:opacity-20 [@media(hover:none)]:opacity-20 cursor-not-allowed"
);

/**
 * On a phone, the − and + show with the row's other actions, on a line of their
 * own: around the count, they would take the card's name its width.
 */
const PHONE_STEPPER_CLASS =
  "stacked-row:group-data-[actions=closed]:[&>button]:hidden stacked-row:group-data-[actions=open]:order-1 stacked-row:group-data-[actions=open]:basis-full";

/** "Set as commander": a dimmed row icon button in the text colour under the pointer. */
const SET_AS_COMMANDER_CLASS = cn(
  DIMMED_ROW_ICON_BUTTON_CLASS,
  "hover:text-[var(--text-primary)]"
);

/**
 * The row's card in the Scryfall shape that the catalogue rules and the
 * printing selector read. It carries only what the row stored; nothing is
 * invented to fill the type. The id is the row's printing, so the selector
 * opens on the printing the deck holds.
 */
function asCatalogCard(card: DeckCard): ScryfallCard {
  return {
    id: card.scryfallId ?? card.id,
    name: card.name,
    mana_cost: card.manaCost,
    cmc: card.cmc,
    type_line: card.typeLine,
    oracle_text: card.oracleText,
    color_identity: card.colorIdentity,
    power: card.power ?? undefined,
    toughness: card.toughness ?? undefined,
    layout: card.layout,
    image_uris: card.imageUri ? { grid: card.imageUri } : undefined,
    prices: card.price === null ? undefined : { usd: String(card.price) },
    card_faces: card.cardFaces?.map((face) => ({
      name: face.name,
      mana_cost: face.manaCost,
      type_line: face.typeLine,
      oracle_text: face.oracleText,
    })),
  };
}

/**
 * The row's copy count, with − and + around it when the count can change.
 *
 * The limit is `maxQuantity`, the rule `updateCardQuantity` clamps to, so the
 * buttons never offer a step the store would refuse. A card the deck may hold
 * only once shows the bare count at one copy, since neither button could do
 * anything there; above its limit (an import of "2 Sol Ring") it keeps − so
 * the player can bring it back down. The count never goes below one: removing
 * the card is the row's × button.
 */
export function CardQuantityStepper({ card }: { readonly card: DeckCard }) {
  const t = useTranslations("card.quantity");
  const name = useLocalizedDeckName(card.name);
  const updateCardQuantity = useDeckStore((s) => s.updateCardQuantity);
  const format = useDeckStore((s) =>
    s.activeDeckId ? s.decks[s.activeDeckId]?.format : undefined
  );
  const commander = useDeckStore((s) =>
    s.activeDeckId ? s.decks[s.activeDeckId]?.commander : undefined
  );
  const partner = useDeckStore((s) =>
    s.activeDeckId ? s.decks[s.activeDeckId]?.partner : undefined
  );
  // CR 100.2a: four copies of a card in a constructed deck; CR 903.5b: one in
  // a singleton deck, basic lands aside. A card whose own text allows more
  // wins over either rule (CR 101.1): "any number", or Seven Dwarves. A
  // commander with no maximum deck size lifts the 99 cap (CR 903.5e).
  const limit = deckCopyLimit(card, {
    format,
    exceptions: commandZoneExceptions({
      commander: commander ?? null,
      partner: partner ?? null,
    }),
  });
  const count = (
    <span className="text-xs text-[var(--text-secondary)] w-4 text-center shrink-0">
      {card.quantity}
    </span>
  );
  if (limit <= 1 && card.quantity <= 1) return count;

  const canRemove = card.quantity > 1;
  const canAdd = card.quantity < limit;
  return (
    <fieldset
      aria-label={t("group", { name })}
      className={cn(
        "m-0 flex min-w-0 items-center shrink-0 border-0 p-0",
        PHONE_STEPPER_CLASS
      )}
    >
      <button
        type="button"
        disabled={!canRemove}
        onClick={() => void updateCardQuantity(card.id, -1)}
        aria-label={t("remove", { name })}
        className={
          canRemove ? ACCENT_ROW_ICON_BUTTON_CLASS : STEP_BUTTON_DISABLED_CLASS
        }
      >
        <Minus className="w-2.5 h-2.5" aria-hidden="true" />
      </button>
      {count}
      <button
        type="button"
        disabled={!canAdd}
        onClick={() => void updateCardQuantity(card.id, 1)}
        aria-label={t("add", { name })}
        className={
          canAdd ? ACCENT_ROW_ICON_BUTTON_CLASS : STEP_BUTTON_DISABLED_CLASS
        }
      >
        <Plus className="w-2.5 h-2.5" aria-hidden="true" />
      </button>
    </fieldset>
  );
}

interface CardRowActionsProps {
  readonly card: DeckCard;
  /** Whether the row offers a private note; the editor shows it on main-deck rows. */
  readonly showNotes: boolean;
}

/**
 * Makes the row's card the deck's commander, through `promoteToCommander`.
 *
 * The store takes the card out of the deck list and calls `setCommander`, so
 * the deck's pairing rule decides whether the current partner stays. The
 * button shows only on a card that can be a commander, in a format that has one.
 */
function SetAsCommanderButton({ card }: { readonly card: DeckCard }) {
  const t = useTranslations("card");
  const name = useLocalizedDeckName(card.name);
  const promoteToCommander = useDeckStore((s) => s.promoteToCommander);
  const formatHasCommander = useDeckStore((s) => {
    const deck = s.activeDeckId ? s.decks[s.activeDeckId] : undefined;
    return getFormatConfig(deck?.format ?? "commander").hasCommander;
  });
  // CR 903.3: a legendary creature, Vehicle or Spacecraft with a power/toughness
  // box; CR 903.3a: or a card whose text says it can be your commander.
  if (!formatHasCommander || !isCommanderEligible(asCatalogCard(card))) {
    return null;
  }
  return (
    <button
      type="button"
      onClick={() => void promoteToCommander(card.id)}
      aria-label={t("setAsCommanderNamed", { name })}
      title={t("setAsCommander")}
      className={SET_AS_COMMANDER_CLASS}
    >
      <Crown className="w-3 h-3" aria-hidden="true" />
    </button>
  );
}

/**
 * Opens the printing selector for the row and saves the chosen printing with
 * `swapCardPrinting`, which keeps the row's quantity, zone, category and note.
 */
function ChangePrintingButton({ card }: { readonly card: DeckCard }) {
  const t = useTranslations("card");
  const name = useLocalizedDeckName(card.name);
  const [isOpen, setIsOpen] = useState(false);
  const swapCardPrinting = useDeckStore((s) => s.swapCardPrinting);
  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        aria-label={t("changePrintingNamed", { name })}
        title={t("changePrinting")}
        className={ACCENT_ROW_ICON_BUTTON_CLASS}
      >
        <ImageIcon className="w-3 h-3" aria-hidden="true" />
      </button>
      {/* Mounted only while open: a deck has a hundred rows, and the builder
          page's own slots already load the code once the page is idle. */}
      {isOpen && (
        <PrintingSelectorModalSlot
          card={asCatalogCard(card)}
          onSelect={(printing) => void swapCardPrinting(card.id, printing)}
          onClose={() => setIsOpen(false)}
        />
      )}
    </>
  );
}

/**
 * The row's edit buttons: the note (when `showNotes` is set), "set as
 * commander" (on a card that can be one, in a format that has one), "change printing", and the "More"
 * menu that sends the card to the collection or another deck.
 */
export function CardRowActions({ card, showNotes }: CardRowActionsProps) {
  const name = useLocalizedDeckName(card.name);
  return (
    <>
      {showNotes && (
        <CardNoteInline cardId={card.id} cardName={name} notes={card.notes} />
      )}
      <SetAsCommanderButton card={card} />
      <ChangePrintingButton card={card} />
      <CardRowMoreMenu card={card} />
    </>
  );
}
