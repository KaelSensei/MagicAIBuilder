"use client";
// Modal to select a card printing — shows oracle text alongside all printings
import { useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { X, Loader2 } from "lucide-react";
import Image from "next/image";
import type { ScryfallCard } from "@/lib/scryfall/types";
import { useCardPrintings } from "@/hooks/useCardPrintings";
import { getCardImageUri } from "@/lib/scryfall/images";
import { resolveLocalizedText, toScryfallLang } from "@/lib/scryfall/localized";
import { Modal, ModalTitle } from "@/components/ui/Modal";
import { DIALOG_CLOSE_TARGET, DIALOG_POSITION } from "@/components/ui/dialog-layout";
import { CardRulingsPanel } from "@/components/card/CardRulingsPanel";
import { ScryfallPrices } from "@/components/card/ScryfallPrices";
import { useCollectionStore } from "@/lib/collection/store";
import type { CollectionCard } from "@/lib/collection/types";


/** The card whose printings to show, and what the player does with them. */
export interface PrintingSelectorModalProps {
  readonly card: ScryfallCard;
  readonly onSelect: (card: ScryfallCard) => void;
  readonly onClose: () => void;
}

import { ManaCostDisplay } from "./ManaSymbol";

function ownedQuantity(
  id: string,
  collectionCards: Readonly<Record<string, CollectionCard>>,
  collectionCardsFoil: Readonly<Record<string, CollectionCard>>
): number {
  return (collectionCards[id]?.quantity ?? 0) + (collectionCardsFoil[id]?.quantity ?? 0);
}

export function PrintingSelectorModal({
  card,
  onSelect,
  onClose,
}: PrintingSelectorModalProps) {
  const t = useTranslations("card");
  const tCommon = useTranslations("common");
  const tOwnership = useTranslations("collection.ownership");
  const locale = useLocale();
  const { data, isLoading } = useCardPrintings(card.name, toScryfallLang(locale));
  const [previewedPrintingId, setPreviewedPrintingId] = useState(card.id);
  const [ownedOnly, setOwnedOnly] = useState(false);
  const collectionCards = useCollectionStore((state) => state.collectionCards);
  const collectionCardsFoil = useCollectionStore((state) => state.collectionCardsFoil);

  const printings = useMemo(() => {
    const available = data?.data ?? [card];
    return [...available].sort((first, second) =>
      Number(ownedQuantity(second.id, collectionCards, collectionCardsFoil) > 0) -
      Number(ownedQuantity(first.id, collectionCards, collectionCardsFoil) > 0)
    );
  }, [card, data?.data, collectionCards, collectionCardsFoil]);
  const visiblePrintings = ownedOnly
    ? printings.filter((printing) => ownedQuantity(printing.id, collectionCards, collectionCardsFoil) > 0)
    : printings;
  const previewedPrinting =
    visiblePrintings.find((printing) => printing.id === previewedPrintingId) ??
    visiblePrintings[0] ??
    card;

  useEffect(() => {
    setPreviewedPrintingId(card.id);
  }, [card.id]);

  // Read the previewed printing, not the card the modal was opened with: with
  // localised printings in the list, picking one has to change the text shown.
  const face = previewedPrinting.card_faces?.[0];
  const manaCost = face?.mana_cost ?? previewedPrinting.mana_cost ?? "";
  const { name, typeLine, oracleText } = resolveLocalizedText(previewedPrinting);

  return (
    <Modal
      open
      onClose={onClose}
      maxWidth="max-w-5xl"
      showClose={false}
      className={`${DIALOG_POSITION} max-sm:mx-0 sm:max-h-[90vh] flex flex-col`}
    >
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-4 border-b border-(--border) shrink-0">
        <div>
          <ModalTitle className="text-base font-semibold text-(--text-primary)">
            {name}
          </ModalTitle>
          <p className="text-xs text-(--text-secondary) mt-0.5">
            {isLoading
              ? t("loadingPrintings")
              : t("printingsAvailable", { count: visiblePrintings.length })}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={tCommon("actions.close")}
          className={`${DIALOG_CLOSE_TARGET} text-(--text-secondary) hover:text-(--text-primary) transition-colors`}
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Body: stacked on a phone (I-117 requirement 5.1), two columns from sm up. The sheet
          scrolls as one below sm, and the card details sit after the printings so choosing one —
          the dialog's purpose — stays in reach without scrolling past the rules text. */}
      <div
        data-testid="printing-selector-body"
        className="flex flex-1 flex-col overflow-y-auto sm:flex-row sm:overflow-hidden"
      >
        {/* Oracle text — left column from sm up, below the printings on a phone */}
        <div
          data-testid="printing-selector-details"
          className="order-last sm:order-none w-full sm:w-64 shrink-0 border-t sm:border-t-0 sm:border-r border-(--border) p-4 flex flex-col gap-3 sm:overflow-y-auto"
        >
          {manaCost && (
            <div>
              <ManaCostDisplay manaCost={manaCost} />
            </div>
          )}
          <p className="text-xs font-medium text-(--text-primary) italic border-b border-(--border) pb-2">
            {typeLine}
          </p>

          {oracleText ? (
            <p className="text-xs text-(--text-secondary) leading-relaxed whitespace-pre-line">
              {oracleText}
            </p>
          ) : (
            <p className="text-xs text-(--text-secondary) italic opacity-50">
              {t("noText")}
            </p>
          )}

          <CardRulingsPanel
            key={previewedPrinting.id}
            cardId={previewedPrinting.id}
          />

          <ScryfallPrices
            card={card}
            className="mt-auto pt-2 border-t border-(--border)"
          />
        </div>

        {/* Right — Printings grid + desktop hover preview */}
        <div className="flex-none p-4 sm:flex-1 sm:overflow-hidden">
          {isLoading ? (
            <div className="flex items-center justify-center h-40">
              <Loader2 className="w-6 h-6 animate-spin text-(--accent-text)" />
            </div>
          ) : (
            <div className="flex sm:h-full gap-4">
              <div className="min-w-0 flex-1 flex flex-col gap-3">
                <button
                  type="button"
                  aria-pressed={ownedOnly}
                  onClick={() => setOwnedOnly((value) => !value)}
                  className={`self-start rounded-md border px-3 py-1.5 text-xs font-medium transition-colors ${ownedOnly ? "border-(--accent) bg-(--surface) text-(--text-primary)" : "border-(--border) text-(--text-secondary) hover:text-(--text-primary)"}`}
                >
                  {t("ownedPrintingsOnly")}
                </button>
                <div className="min-h-0 flex-1 sm:overflow-y-auto grid grid-cols-3 sm:grid-cols-4 xl:grid-cols-5 content-start gap-4">
                  {ownedOnly && visiblePrintings.length === 0 && (
                    <output className="col-span-full py-10 text-center text-sm text-(--text-secondary)">
                      {t("noOwnedPrintings")}
                    </output>
                  )}
                  {visiblePrintings.map((printing) => (
                    <div key={printing.id} className="flex flex-col gap-1.5">
                      <button
                        type="button"
                        aria-label={`${resolveLocalizedText(printing).name} — ${printing.set_name ?? printing.set}`}
                        onClick={() => {
                          onSelect(printing);
                          onClose();
                        }}
                        onMouseEnter={() => setPreviewedPrintingId(printing.id)}
                        className="relative rounded-[4.75%] overflow-hidden border-2 transition-all"
                        style={{
                          borderColor:
                            previewedPrinting.id === printing.id
                              ? "var(--accent)"
                              : "transparent",
                          transform:
                            previewedPrinting.id === printing.id
                              ? "scale(1.04)"
                              : "scale(1)",
                          boxShadow:
                            previewedPrinting.id === printing.id
                              ? "0 0 12px var(--accent)40"
                              : "none",
                        }}
                      >
                        <Image
                          src={getCardImageUri(printing, "grid")}
                          // The button around it names the printing.
                          alt=""
                          width={220}
                          height={308}
                          className="block w-full h-auto"
                          unoptimized
                        />
                      </button>
                      <p className="text-[0.6875rem] text-(--text-secondary) text-center truncate">
                        {printing.set}
                      </p>
                      {ownedQuantity(printing.id, collectionCards, collectionCardsFoil) > 0 && (
                        <p className="text-[0.6875rem] text-[var(--tone-success)] text-center font-medium">
                          {tOwnership("ownedCount", { count: ownedQuantity(printing.id, collectionCards, collectionCardsFoil) })}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {visiblePrintings.length > 0 && (
                <aside className="hidden lg:flex w-72 shrink-0 flex-col rounded-xl border border-(--border) bg-(--surface) p-3">
                  <div className="overflow-hidden rounded-[4.75%] border border-(--border)">
                    <Image
                      src={getCardImageUri(previewedPrinting, "display")}
                      alt={t("previewOf", { name })}
                      width={336}
                      height={468}
                      className="block w-full h-auto"
                      unoptimized
                    />
                  </div>
                  <div className="pt-3">
                    <p className="text-sm font-medium text-(--text-primary)">
                      {previewedPrinting.set_name ?? previewedPrinting.name}
                    </p>
                    <p className="mt-1 text-xs text-(--text-secondary)">
                      {previewedPrinting.set}
                    </p>
                  </div>
                </aside>
              )}
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}
