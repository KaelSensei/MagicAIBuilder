"use client";
/**
 * "Add a wanted card": search a card, say which copies would do, and add it to the wanted list.
 *
 * Collection context (ui). The dialog stays open after an add, ready for the next card.
 *
 * @module components/collection/wanted/AddWantedCardDialog
 */
import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { CollectionCardSearch } from "@/components/collection/CollectionCardSearch";
import { Button } from "@/components/ui/Button";
import { Modal, ModalTitle } from "@/components/ui/Modal";
import { useCollectionCardSearch } from "@/hooks/useCollectionCardSearch";
import { useToastStore } from "@/hooks/useToast";
import type { WantedListWrites } from "@/hooks/useWantedList";
import {
  formPrintingOfCard,
  formValuesOf,
  type FormPrinting,
} from "@/lib/collection/wanted/wanted-form";
import {
  WANTED_DEFAULTS,
  type WantedFields,
} from "@/lib/collection/wanted/wanted-item";
import { WantedForm } from "./WantedForm";

const NEW_CARD = formValuesOf(WANTED_DEFAULTS);

interface AddWantedCardDialogProps {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly onAdd: WantedListWrites["add"];
}

/** What the last add came to, said in the dialog. */
interface Added {
  readonly kind: "added" | "listed";
  readonly name: string;
}

/** The card found, what the last add came to, and the add itself. */
function useAddingCards(onAdd: WantedListWrites["add"]) {
  const t = useTranslations("collection.wanted");
  const [found, setFound] = useState<FormPrinting | null>(null);
  const [last, setLast] = useState<Added | null>(null);
  /** Which opening of the dialog this is: an add answered after a close belongs to an earlier one. */
  const opening = useRef(0);
  const field = useRef<HTMLInputElement>(null);

  const backToSearch = () => {
    setFound(null);
    field.current?.focus();
  };
  const choose = (printing: FormPrinting) => {
    setLast(null);
    setFound(printing);
  };
  const leave = () => {
    opening.current += 1;
    setFound(null);
    setLast(null);
  };
  const add = async (fields: WantedFields, printing: FormPrinting) => {
    const { cardName: name, scryfallId } = printing;
    const addedDuring = opening.current;
    const outcome = await onAdd({ ...fields, scryfallId });
    const isStillOpen = addedDuring === opening.current;
    if (outcome.kind === "refused") {
      // Its own line has nowhere to show once the player closed the dialog.
      if (!isStillOpen) {
        const words = `${name} — ${t(`refused.${outcome.why}`)}`;
        useToastStore.getState().add("error", words);
      }
      return outcome.why;
    }
    if (isStillOpen) {
      setLast({ kind: outcome.kind, name });
      backToSearch();
    }
    return null;
  };
  return { found, last, field, choose, backToSearch, leave, add };
}

/** The dialog. */
export function AddWantedCardDialog({
  open,
  onClose,
  onAdd,
}: AddWantedCardDialogProps) {
  const t = useTranslations("collection.wanted");
  const search = useCollectionCardSearch();
  const { found, last, field, choose, backToSearch, leave, add } =
    useAddingCards(onAdd);
  const close = () => {
    leave();
    search.settle("");
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={close}
      maxWidth="max-w-lg"
      className="max-h-[90dvh] overflow-y-auto p-4 sm:p-6"
      showClose={false}
    >
      <ModalTitle className="mb-4 text-lg font-semibold text-[var(--text-primary)]">
        {t("add")}
      </ModalTitle>
      <CollectionCardSearch
        search={search}
        onSelect={(card) => {
          choose(formPrintingOfCard(card));
          search.settle("");
        }}
        inputRef={field}
      />
      {/* There from the start, so that a screen reader hears what it comes to say. */}
      <output className="mb-4 block text-sm break-words text-[var(--text-primary)] empty:mb-0">
        {last && t(`form.${last.kind}`, { name: last.name })}
      </output>
      {found ? (
        <WantedForm
          key={found.scryfallId}
          heading={found.cardName}
          initial={{ values: NEW_CARD, printing: found }}
          submitLabel={t("form.add")}
          onSubmit={add}
          onCancel={backToSearch}
        />
      ) : (
        <div className="flex justify-end">
          <Button variant="ghost" onClick={close}>
            {t("form.close")}
          </Button>
        </div>
      )}
    </Modal>
  );
}
