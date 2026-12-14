"use client";
/**
 * "Choose from the commanders you own": the deck wizard's commander step starts from the player's
 * collection (I-54 slice 17).
 *
 * Collection context, browser side. Closed, it reads nothing; opened, it lists the owned cards
 * that can be a commander of exactly the chosen colours, through the "Collection only" search.
 * The list is in name order: popularity never orders a suggestion (I-54, I-76 5.3).
 * Not responsible for: partner pairs, and whether an owned copy is free or in another deck (I-16).
 *
 * @module components/deck/OwnedCommanderPicker
 */
import { useId, useState } from "react";
import { ChevronDown } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  useCardSearchResults,
  type CardSearchResults,
} from "@/hooks/useCardSearchResults";
import { useCollectionStore } from "@/lib/collection/store";
import { isCommanderEligible } from "@/lib/deck/commander-eligibility";
import { getListedImageUri } from "@/lib/scryfall/images";
import { commanderIdentityQuery } from "@/lib/scryfall/owned-commander-query";
import type { ScryfallCard } from "@/lib/scryfall/types";

/** The wizard's colours and commander, and what a choice reports. */
export interface OwnedCommanderPickerProps {
  /** The wizard's colour keys, `C` for colourless. */
  readonly colors: readonly string[];
  /** The English name of the commander already chosen, or an empty string. */
  readonly selectedName: string;
  readonly onSelect: (name: string, card: ScryfallCard) => void;
}

/**
 * The button and, once opened, the list. Renders nothing for a player whose collection is empty,
 * not loaded, or who is signed out: the search field above still finds every commander.
 */
export function OwnedCommanderPicker({
  colors,
  selectedName,
  onSelect,
}: OwnedCommanderPickerProps) {
  const t = useTranslations("deck.ownedCommanders");
  const ownsCards = useCollectionStore(
    (s) =>
      Object.keys(s.collectionCards).length > 0 ||
      Object.keys(s.collectionCardsFoil).length > 0
  );
  const [open, setOpen] = useState(false);
  const panelId = useId();
  if (!ownsCards) return null;

  return (
    <div className="w-full">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onClick={() => setOpen((shown) => !shown)}
        className="w-full flex items-center justify-between px-4 py-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] text-sm text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-colors"
      >
        {t("open")}
        <ChevronDown
          aria-hidden
          className={`w-4 h-4 transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>
      {open && (
        <div id={panelId} className="mt-2">
          <OwnedCommanderList
            colors={colors}
            selectedName={selectedName}
            onSelect={onSelect}
          />
        </div>
      )}
    </div>
  );
}

/** The opened panel: what the check found, then the commanders. */
function OwnedCommanderList({
  colors,
  selectedName,
  onSelect,
}: OwnedCommanderPickerProps) {
  const t = useTranslations("deck.ownedCommanders");
  const results = useCardSearchResults(commanderIdentityQuery(colors), {
    collectionOnly: true,
    // The picker only opens on a loaded collection, which only a signed-in player has.
    sessionStatus: "authenticated",
  });
  const commanders = results.cards
    .filter(isCommanderEligible)
    .sort((left, right) => left.name.localeCompare(right.name, "en"));

  return (
    <>
      <output className="block px-1 text-xs text-[var(--text-secondary)]">
        {statusText(results, commanders.length, t)}
      </output>
      <PartialCheckNote results={results} />
      {commanders.length > 0 && (
        <ul
          aria-label={t("listLabel")}
          className="mt-2 max-h-56 overflow-y-auto rounded-xl border border-[var(--border)]"
        >
          {commanders.map((card) => (
            <li key={card.id}>
              <CommanderChoice
                card={card}
                selected={card.name === selectedName}
                onSelect={onSelect}
              />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

type PickerTranslator = ReturnType<
  typeof useTranslations<"deck.ownedCommanders">
>;

/** The one sentence that says where the check stands. */
function statusText(
  results: CardSearchResults,
  found: number,
  t: PickerTranslator
): string {
  if (results.isLoading) return t("loading");
  if (results.error) return t("failed");
  return found > 0 ? t("found", { count: found }) : t("none");
}

/** Says how far the check went when it could not read every commander. */
function PartialCheckNote({
  results,
}: {
  readonly results: CardSearchResults;
}) {
  const t = useTranslations("deck.ownedCommanders");
  const check = results.collectionOnly;
  if (check?.kind !== "scanned" || check.complete) return null;
  return (
    <p className="px-1 mt-1 text-xs text-[var(--text-secondary)]">
      {t("partial", {
        checked: check.scannedCards,
        total: check.totalMatches,
      })}
    </p>
  );
}

/** One owned commander, as a toggle-like choice named by its card. */
function CommanderChoice({
  card,
  selected,
  onSelect,
}: {
  readonly card: ScryfallCard;
  readonly selected: boolean;
  readonly onSelect: OwnedCommanderPickerProps["onSelect"];
}) {
  const art = getListedImageUri(
    card.image_uris ?? card.card_faces?.[0]?.image_uris,
    "art"
  );
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={() => onSelect(card.name, card)}
      className={`w-full flex items-center gap-3 px-3 py-2 text-left text-sm text-[var(--text-primary)] transition-colors hover:bg-[var(--surface-hover)] ${
        selected ? "bg-[var(--accent)]/10" : ""
      }`}
    >
      {art && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={art}
          alt=""
          loading="lazy"
          className="w-9 h-9 rounded-md object-cover"
        />
      )}
      {card.name}
    </button>
  );
}
