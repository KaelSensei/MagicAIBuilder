"use client";
/**
 * The list of the sets the player owns cards of: a sheet from the bottom edge
 * on a phone, a centred box from `sm` up (I-06).
 *
 * Collection context, page UI, loaded on demand by `CollectionSetFilter`. It
 * stays mounted while closed: a card added while one set is shown has its own
 * set read, and joins the cards shown when it is that one.
 *
 * @module components/collection/CollectionSetDialog
 */
import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { MODAL_PHONE_SHEET } from "@/components/ui/dialog-layout";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { cn } from "@/components/ui/utils";
import { usePrintingSets } from "@/hooks/usePrintingSets";
import {
  chooseSet,
  matchingSets,
  ownedSets,
  withPrintingsOf,
  type OwnedSet,
} from "@/lib/collection/collection-sets";
import type { CollectionSetFilterProps } from "./collection-set-props";

interface CollectionSetDialogProps extends CollectionSetFilterProps {
  readonly open: boolean;
  readonly onClose: () => void;
  /** Where focus goes on close when nothing had it before. Keep it stable. */
  readonly returnFocusFallback: () => HTMLElement | null;
}

/** Reads the sets of the cards owned, then lists them. */
export function CollectionSetDialog({
  open,
  onClose,
  returnFocusFallback,
  rows,
  chosen,
  onChoose,
}: CollectionSetDialogProps) {
  const t = useTranslations("collection.set");
  const reading = usePrintingSets(rows, open || chosen !== null);
  const { known, read, total, failed, retry } = reading;

  useEffect(() => {
    if (!chosen) return;
    const current = withPrintingsOf(chosen, known);
    if (current !== chosen) onChoose(current);
  }, [chosen, known, onChoose]);

  // Opening the list again is another try.
  useEffect(() => {
    if (open) retry();
  }, [open, retry]);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t("title")}
      className={MODAL_PHONE_SHEET}
      returnFocusFallback={returnFocusFallback}
    >
      <div className="space-y-3 px-5 py-4 text-sm text-[var(--text-primary)]">
        {read < total && !failed ? (
          <Reading read={read} total={total} />
        ) : (
          <SetList
            reading={reading}
            rows={rows}
            chosenCode={chosen?.code ?? null}
            onPick={(set) => {
              onChoose(chooseSet(set, known));
              onClose();
            }}
          />
        )}
      </div>
    </Modal>
  );
}

/** How far the lookup is, and why there is one. */
function Reading({
  read,
  total,
}: {
  readonly read: number;
  readonly total: number;
}) {
  const t = useTranslations("collection.set");
  const progress = t("progress", { read, total });
  return (
    <>
      <p className="text-[var(--text-secondary)]">{t("hint")}</p>
      <progress
        className="block h-2 w-full accent-[var(--accent)]"
        aria-label={progress}
        max={total}
        value={read}
      />
      <p className="tabular-nums">{progress}</p>
    </>
  );
}

/** The search field and the sets it finds, with what is missing from the count. */
function SetList({
  reading: { known, retry },
  rows,
  chosenCode,
  onPick,
}: Pick<CollectionSetDialogProps, "rows"> & {
  readonly reading: ReturnType<typeof usePrintingSets>;
  readonly chosenCode: string | null;
  readonly onPick: (set: OwnedSet) => void;
}) {
  const t = useTranslations("collection.set");
  const [words, setWords] = useState("");
  const { sets, unknownCopies, unreadCopies } = useMemo(
    () => ownedSets(rows, known),
    [rows, known]
  );
  const found = matchingSets(sets, words);
  return (
    <>
      {unreadCopies > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p role="alert" className="text-[var(--tone-danger)]">
            {t("failed", { count: unreadCopies })}
          </p>
          <Button
            variant="secondary"
            className={TOUCH_MIN_HEIGHT}
            onClick={retry}
          >
            {t("retry")}
          </Button>
        </div>
      )}
      <Input
        aria-label={t("search")}
        placeholder={t("search")}
        value={words}
        onChange={(event) => setWords(event.target.value)}
        className="w-full"
      />
      <output className="block text-[var(--text-secondary)] empty:hidden">
        {found.length === 0 && t(sets.length === 0 ? "none" : "noMatch")}
      </output>
      <ul className="max-h-[50dvh] overflow-y-auto">
        {found.map((set) => (
          <li key={set.code}>
            <SetButton
              set={set}
              isChosen={set.code === chosenCode}
              onPick={onPick}
            />
          </li>
        ))}
      </ul>
      {unknownCopies > 0 && (
        <p className="text-xs text-[var(--text-secondary)]">
          {t("unknown", { count: unknownCopies })}
        </p>
      )}
    </>
  );
}

function SetButton({
  set,
  isChosen,
  onPick,
}: {
  readonly set: OwnedSet;
  readonly isChosen: boolean;
  readonly onPick: (set: OwnedSet) => void;
}) {
  const t = useTranslations("collection.set");
  return (
    <button
      type="button"
      aria-pressed={isChosen}
      onClick={() => onPick(set)}
      className={cn(
        TOUCH_MIN_HEIGHT,
        "flex w-full items-center gap-2 rounded-[var(--radius-control)] px-2 py-2 text-left outline-offset-[-2px] hover:bg-[var(--surface-hover)]",
        isChosen && "bg-[var(--accent-soft)] font-semibold"
      )}
    >
      <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
        {set.name}{" "}
        <span className="text-xs text-[var(--text-secondary)]">
          {set.code.toUpperCase()}
        </span>
      </span>
      <span className="shrink-0 text-[var(--text-secondary)] tabular-nums">
        {t("copies", { count: set.copies })}
      </span>
    </button>
  );
}
