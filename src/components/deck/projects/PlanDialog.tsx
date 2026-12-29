"use client";
/**
 * Plans a commander for a slot: a card found by search, and a short note.
 *
 * Deck building context (ui). Only the card's Oracle id is sent; the server reads the card again and
 * says when it does not fit.
 *
 * @module components/deck/projects/PlanDialog
 */
import { useEffect, useId, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { CollectionCardSearch } from "@/components/collection/CollectionCardSearch";
import { Button } from "@/components/ui/Button";
import { ErrorLine } from "@/components/ui/ErrorLine";
import { Input } from "@/components/ui/Input";
import { Modal, ModalTitle } from "@/components/ui/Modal";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { cn } from "@/components/ui/utils";
import { useCollectionCardSearch } from "@/hooks/useCollectionCardSearch";
import { useConfirmedAction } from "@/hooks/useConfirmedAction";
import type { IdentityColor } from "@/lib/deck/player-stats";
import type { SlotPlan } from "@/lib/deck/project-fill";
import { MAX_PLAN_NOTE } from "@/lib/deck/projects/deck-project";
import type { PlanRequest } from "@/lib/deck/projects/slot-changes";
import type { ProjectRefusal } from "@/lib/deck/projects/project-requests";
import { oracleIdOf, wholeNameOf } from "@/lib/scryfall/reversible";
import { PROJECT_FIELD_LABEL } from "./ProjectNameField";
import { useIdentityWords, useRefusalWords } from "./use-project-words";

interface PlanFormProps {
  readonly identity: readonly IdentityColor[];
  /** The plan the slot has, or null. */
  readonly plan: SlotPlan | null;
  /** @returns why the plan was refused, or null once the page shows it */
  readonly onPlan: (plan: PlanRequest) => Promise<ProjectRefusal | null>;
  readonly onClose: () => void;
  /** Tells the dialog that a plan is on its way, so that it stays open. */
  readonly onBusy: (busy: boolean) => void;
}

interface Chosen {
  readonly oracleId: string;
  readonly name: string;
}

const chosenIn = (plan: SlotPlan | null): Chosen | null =>
  plan?.commanderOracleId && plan.commanderName
    ? { oracleId: plan.commanderOracleId, name: plan.commanderName }
    : null;

function PlanForm({ identity, plan, onPlan, onClose, onBusy }: PlanFormProps) {
  const t = useTranslations("projects");
  const refusalWords = useRefusalWords();
  const search = useCollectionCardSearch();
  const noteId = useId();
  const noteField = useRef<HTMLInputElement>(null);
  const [chosen, setChosen] = useState(() => chosenIn(plan));
  const [note, setNote] = useState(plan?.note ?? "");
  const { busy, failure, confirm, reset } = useConfirmedAction<ProjectRefusal>(
    async () =>
      chosen
        ? onPlan({
            commanderOracleId: chosen.oracleId,
            ...(note.trim() !== "" && { note }),
          })
        : { why: "cardGone" },
    onClose
  );
  useEffect(() => onBusy(busy), [busy, onBusy]);

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (!busy && chosen) void confirm();
      }}
    >
      <p>{t("planForm.hint")}</p>
      <div>
        <CollectionCardSearch
          search={search}
          onSelect={(card) => {
            const oracleId = oracleIdOf(card);
            setChosen(
              oracleId ? { oracleId, name: wholeNameOf(card.name) } : null
            );
            reset();
            search.settle("");
            // The result pressed leaves with the list.
            noteField.current?.focus();
          }}
        />
        {/* There from the start, so that a screen reader hears the card chosen. */}
        <output className="block [overflow-wrap:anywhere] text-[var(--text-primary)]">
          {chosen && t("planForm.chosen", { name: chosen.name })}
        </output>
      </div>
      <div className="space-y-1">
        <label htmlFor={noteId} className={PROJECT_FIELD_LABEL}>
          {t("planForm.note")}
        </label>
        <Input
          id={noteId}
          ref={noteField}
          value={note}
          maxLength={MAX_PLAN_NOTE}
          autoComplete="off"
          onChange={(event) => setNote(event.target.value)}
          className={cn(TOUCH_MIN_HEIGHT, "w-full")}
        />
      </div>
      {failure && (
        <ErrorLine className="text-sm">
          {refusalWords(failure, identity)}
        </ErrorLine>
      )}
      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="secondary" onClick={onClose}>
          {t("planForm.cancel")}
        </Button>
        <Button type="submit" disabled={!chosen} aria-disabled={busy}>
          {t(busy ? "planForm.saving" : "planForm.save")}
        </Button>
      </div>
    </form>
  );
}

interface PlanDialogProps extends Omit<PlanFormProps, "onBusy"> {
  readonly open: boolean;
}

export function PlanDialog({ open, onClose, ...form }: PlanDialogProps) {
  const t = useTranslations("projects.planForm");
  const slot = useIdentityWords()(form.identity);
  const [busy, setBusy] = useState(false);
  const close = () => {
    if (!busy) onClose();
  };
  return (
    <Modal
      open={open}
      onClose={close}
      className="max-h-[90dvh] overflow-y-auto p-4 text-sm text-[var(--text-secondary)] sm:p-6"
      showClose={false}
    >
      <ModalTitle className="mb-4 text-lg font-semibold text-[var(--text-primary)]">
        {t("title", { slot })}
      </ModalTitle>
      <PlanForm {...form} onClose={onClose} onBusy={setBusy} />
    </Modal>
  );
}
