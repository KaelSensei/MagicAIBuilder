"use client";
// Dialog for adding a card to the collection via search
import { useState, useCallback, useId, useRef } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { Plus, Search, Loader2, Check } from "lucide-react";
import { useCollectionCardSearch } from "@/hooks/useCollectionCardSearch";
import { useToastStore } from "@/hooks/useToast";
import { useCollectionStore } from "@/lib/collection/store";
import { CARD_CONDITIONS, type CardCondition } from "@/lib/collection/types";
import type { ScryfallCard } from "@/lib/scryfall/types";
import { getCardImageUri } from "@/lib/scryfall/images";
import { priceUsdOf } from "@/lib/scryfall/price";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Modal, ModalTitle } from "@/components/ui/Modal";
import { TOUCH_BUTTONS_INSIDE } from "@/components/ui/target-size";
import { cn } from "@/components/ui/utils";

/**
 * Optional control by the page, both props or neither, as `ImportDialog`
 * takes them. The collection page holds the open state so its empty state's
 * "Add cards" opens this same dialog; left out, the dialog keeps its own state
 * and opens from its trigger only.
 */
export type AddToCollectionDialogProps =
  | { readonly open?: never; readonly onOpenChange?: never }
  | {
      readonly open: boolean;
      readonly onOpenChange: (open: boolean) => void;
    };

/** The page's open state when it passes one, else the dialog's own. */
function useOpenState(
  props: AddToCollectionDialogProps
): readonly [boolean, (open: boolean) => void] {
  const [ownOpen, setOwnOpen] = useState(false);
  if (props.open === undefined) return [ownOpen, setOwnOpen];
  return [props.open, props.onOpenChange];
}

/**
 * The dialog's own "Add Card", where focus goes on close once the element
 * that opened the dialog has left: the empty collection's "Add cards"
 * unmounts when a first card is added, while the dialog stays open for the
 * next one.
 */
function useTriggerFocusFallback() {
  const triggerId = useId();
  const findTrigger = useCallback(
    () => document.getElementById(triggerId),
    [triggerId]
  );
  return { triggerId, findTrigger };
}

/**
 * Why the dialog lists no card: the search failed, with a way to send it
 * again, or it found none. Nothing in every other phase.
 */
function CardSearchNotice({
  phase,
  resultCount,
  onRetry,
}: {
  readonly phase: ReturnType<typeof useCollectionCardSearch>["phase"];
  readonly resultCount: number;
  readonly onRetry: () => void;
}) {
  const t = useTranslations("collection.dialog");
  if (phase === "failed") {
    return (
      <div role="alert" className="mb-4 flex flex-wrap items-center gap-3">
        <p className="text-sm text-[var(--tone-danger)]">{t("searchFailed")}</p>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={onRetry}
          className="[@media(pointer:coarse)]:min-h-11"
        >
          {t("retrySearch")}
        </Button>
      </div>
    );
  }
  if (phase === "found" && resultCount === 0) {
    return (
      <output className="mb-4 block text-sm text-[var(--text-secondary)]">
        {t("noMatch")}
      </output>
    );
  }
  return null;
}

/**
 * "Add Card" and the dialog it opens: search a card, pick its quantity, foil
 * and condition, and add it to the collection. The dialog stays open after an
 * add, ready for the next card.
 *
 * An add the server did not save says so and keeps every choice, so the same
 * button retries it; when the dialog has been closed meanwhile, a toast says so
 * instead (I-06 AC-06-04 and AC-06-101).
 */
export function AddToCollectionDialog(props: AddToCollectionDialogProps) {
  const t = useTranslations("collection.dialog");
  const tNotSaved = useTranslations("collection.notSaved");
  const format = useFormatter();
  const [open, setOpen] = useOpenState(props);
  const { triggerId, findTrigger } = useTriggerFocusFallback();
  const search = useCollectionCardSearch();
  const [selected, setSelected] = useState<ScryfallCard | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [foil, setFoil] = useState(false);
  const [condition, setCondition] = useState<CardCondition>("NM");
  const [added, setAdded] = useState(false);
  const [addFailed, setAddFailed] = useState(false);
  /** Which opening of the dialog this is: an add answered after a close belongs to an earlier one. */
  const opening = useRef(0);

  const { addToCollection, isSyncing } = useCollectionStore();

  /** The price column of a result row; empty when Scryfall has no usable price. */
  const listedPrice = (card: ScryfallCard): string => {
    const usd = priceUsdOf(card);
    return usd === null
      ? ""
      : format.number(usd, { style: "currency", currency: "USD" });
  };

  const handleSelect = (card: ScryfallCard) => {
    setSelected(card);
    setAddFailed(false);
    search.settle(card.name);
  };

  /** Back to an empty dialog, ready for the next card. */
  const clearForm = () => {
    setSelected(null);
    search.settle("");
    setQuantity(1);
    setFoil(false);
    setCondition("NM");
    setAdded(false);
    setAddFailed(false);
  };

  /** An ended session cannot save a second try, so its sentence asks to sign in. */
  const notAdded = (name: string): string =>
    tNotSaved(
      useCollectionStore.getState().sessionEnded ? "signedOut" : "added",
      { name }
    );

  /** For a dialog the player has closed: its own message has nowhere to show. */
  const reportNotAdded = (name: string) =>
    useToastStore.getState().add("error", notAdded(name));

  const handleAdd = async () => {
    if (!selected) return;
    const addedDuring = opening.current;
    const isStillOpen = () => addedDuring === opening.current;
    setAddFailed(false);
    const outcome = await addToCollection({
      scryfallId: selected.id,
      name: selected.name,
      quantity,
      foil,
      condition,
      price: priceUsdOf(selected),
      imageUri: getCardImageUri(selected, "grid"),
    });
    if (outcome === "failed") {
      if (isStillOpen()) setAddFailed(true);
      else reportNotAdded(selected.name);
      return;
    }
    if (!isStillOpen()) return;
    setAdded(true);
    setTimeout(() => {
      if (isStillOpen()) clearForm();
    }, 1200);
  };

  const handleClose = () => {
    opening.current += 1;
    setOpen(false);
    clearForm();
  };

  return (
    <>
      <Button
        id={triggerId}
        type="button"
        variant="primary"
        size="sm"
        onClick={() => setOpen(true)}
      >
        <Plus className="w-3.5 h-3.5" />
        {t("trigger")}
      </Button>

      <Modal
        open={open}
        onClose={handleClose}
        maxWidth="max-w-md"
        className="p-6"
        showClose={false}
        returnFocusFallback={findTrigger}
      >
        <ModalTitle className="text-lg font-semibold text-[var(--text-primary)] mb-4">
          {t("title")}
        </ModalTitle>

        {/* Card search */}
        <div className="relative mb-4">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--text-secondary)]" />
          <Input
            type="text"
            placeholder={t("searchPlaceholder")}
            aria-label={t("searchPlaceholder")}
            value={search.query}
            onChange={(e) => search.type(e.target.value)}
            className="w-full pl-10"
          />
          {search.phase === "searching" && (
            <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 animate-spin text-[var(--text-secondary)]" />
          )}
        </div>

        <CardSearchNotice
          phase={search.phase}
          resultCount={search.results.length}
          onRetry={search.retry}
        />

        {/* Search dropdown */}
        {search.results.length > 0 && (
          <div className="border border-[var(--line)] rounded-lg overflow-hidden mb-4 max-h-48 overflow-y-auto">
            {search.results.map((card) => (
              <button
                type="button"
                key={card.id}
                onClick={() => handleSelect(card)}
                className="w-full flex [@media(pointer:coarse)]:min-h-11 items-center gap-2 px-3 py-2 text-sm text-left hover:bg-[var(--surface-hover)] transition-colors"
              >
                <span className="flex-1 text-[var(--text-primary)] truncate">
                  {card.name}
                </span>
                <span className="text-xs text-[var(--text-secondary)] shrink-0">
                  {listedPrice(card)}
                </span>
              </button>
            ))}
          </div>
        )}

        {/* Card options */}
        {selected && (
          <div className="space-y-3 mb-5">
            <p className="text-sm font-medium text-[var(--text-primary)]">
              {selected.name}
            </p>

            {/* Quantity */}
            <div className="flex items-center gap-3">
              <span className="text-xs text-[var(--text-secondary)] w-20">
                {t("quantity")}
              </span>
              <div
                className={cn("flex items-center gap-2", TOUCH_BUTTONS_INSIDE)}
              >
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="flex h-7 w-7 items-center justify-center rounded-[var(--radius-control)] border border-[var(--line)] text-[var(--text-secondary)] hover:border-[var(--border)] hover:text-[var(--text-primary)]"
                >
                  −
                </button>
                <span className="text-sm text-[var(--text-primary)] w-6 text-center">
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => q + 1)}
                  className="flex h-7 w-7 items-center justify-center rounded-[var(--radius-control)] border border-[var(--line)] text-[var(--text-secondary)] hover:border-[var(--border)] hover:text-[var(--text-primary)]"
                >
                  +
                </button>
              </div>
            </div>

            {/* Condition */}
            <div className="flex items-center gap-3">
              <span className="text-xs text-[var(--text-secondary)] w-20">
                {t("condition")}
              </span>
              <div className={cn("flex flex-wrap gap-1", TOUCH_BUTTONS_INSIDE)}>
                {CARD_CONDITIONS.map((c) => (
                  <button
                    type="button"
                    key={c}
                    onClick={() => setCondition(c)}
                    className={cn(
                      "rounded-[var(--radius-control)] border px-2 py-1 text-xs transition-colors",
                      condition === c
                        ? "border-[var(--accent)] text-[var(--accent-text)] bg-[var(--accent)]/10"
                        : "border-[var(--line)] text-[var(--text-secondary)] hover:border-[var(--border)]"
                    )}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>

            {/* Foil */}
            <div className="flex items-center gap-3">
              <span className="text-xs text-[var(--text-secondary)] w-20">
                {t("foilLabel")}
              </span>
              <button
                type="button"
                onClick={() => setFoil((f) => !f)}
                className={cn(
                  "[@media(pointer:coarse)]:min-h-11 rounded-[var(--radius-control)] border px-3 py-1 text-xs transition-colors",
                  foil
                    ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-text)]"
                    : "border-[var(--line)] text-[var(--text-secondary)] hover:border-[var(--border)]"
                )}
              >
                {foil ? t("foil") : t("nonFoil")}
              </button>
            </div>
          </div>
        )}

        {addFailed && selected && (
          <p role="alert" className="mb-4 text-sm text-[var(--tone-danger)]">
            {notAdded(selected.name)}
          </p>
        )}

        {/* Actions */}
        <div className="flex items-center gap-2 justify-end">
          <Button type="button" variant="ghost" size="sm" onClick={handleClose}>
            {t("cancel")}
          </Button>
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={handleAdd}
            disabled={!selected || isSyncing || added}
          >
            {added && (
              <>
                <Check className="w-3.5 h-3.5" />
                {t("added")}
              </>
            )}
            {!added && isSyncing && (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                {t("adding")}
              </>
            )}
            {!added && !isSyncing && (
              <>
                <Plus className="w-3.5 h-3.5" />
                {t("submit")}
              </>
            )}
          </Button>
        </div>
      </Modal>
    </>
  );
}
