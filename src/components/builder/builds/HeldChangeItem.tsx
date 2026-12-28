"use client";
/**
 * One change the main build overtook, and the player's three choices: their own, the main build's,
 * or another number of copies (I-55 4.4).
 *
 * Deck building (ui), loaded with `BuildScreen`.
 *
 * @module builder/builds/HeldChangeItem
 */
import { useId, useRef, useState, type SyntheticEvent } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { ErrorLine } from "@/components/ui/ErrorLine";
import { Input } from "@/components/ui/Input";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { cn } from "@/components/ui/utils";
import { MAX_COPIES_PER_LINE } from "@/lib/deck/builds/build-limits";
import type { HeldChange } from "@/lib/deck/builds/build-view";
import type { ReviewChoice } from "./use-build-review";
import { useHeldText } from "./use-held-text";

/** Props of {@link HeldChangeItem}. */
export interface HeldChangeItemProps {
  readonly held: HeldChange;
  /** Whether a choice is on its way. */
  readonly isBusy: boolean;
  /** Why the last choice about it was not saved. */
  readonly failure: string | null;
  readonly onChoose: (choice: ReviewChoice) => void;
  /** Taking the main build's cannot be undone, so it is asked first. */
  readonly onAskTakeMain: () => void;
}

/** The change in words, and its buttons. A command-zone slot has no number of copies. */
export function HeldChangeItem({
  held,
  isBusy,
  failure,
  onChoose,
  onAskTakeMain,
}: HeldChangeItemProps) {
  const t = useTranslations("builder.builds.held");
  const { nameOf, inWords } = useHeldText();
  const [isTyping, setIsTyping] = useState(false);
  const typeButton = useRef<HTMLButtonElement>(null);
  const formId = useId();
  const name = nameOf(held);
  return (
    <li className="space-y-2 border-t border-[var(--line)] pt-2 first:border-t-0 first:pt-0">
      <p className="[overflow-wrap:anywhere]">{inWords(held)}</p>
      <div className="flex flex-wrap gap-2">
        <Button
          aria-label={t("keepNamed", { name })}
          aria-disabled={isBusy}
          onClick={() => onChoose({ kind: "keepMine" })}
        >
          {t("keep")}
        </Button>
        <Button
          variant="secondary"
          aria-label={t("dropNamed", { name })}
          aria-disabled={isBusy}
          onClick={onAskTakeMain}
        >
          {t("drop")}
        </Button>
        {held.target === "line" && (
          <Button
            ref={typeButton}
            variant="secondary"
            aria-label={t("copiesNamed", { name })}
            aria-expanded={isTyping}
            aria-controls={isTyping ? formId : undefined}
            onClick={() => setIsTyping((is) => !is)}
          >
            {t("copies")}
          </Button>
        )}
      </div>
      {isTyping && held.target === "line" && (
        <CopiesForm
          id={formId}
          name={name}
          initial={held.wantedQuantity}
          isBusy={isBusy}
          onSubmit={(quantity) => onChoose({ kind: "copies", quantity })}
          onCancel={() => {
            setIsTyping(false);
            typeButton.current?.focus();
          }}
        />
      )}
      {failure !== null && <ErrorLine className="text-sm">{failure}</ErrorLine>}
    </li>
  );
}

/** @returns the copies typed, null for anything but a whole number a line can have */
function copiesIn(typed: string): number | null {
  const copies = Number(typed);
  const isNumber = /^\d+$/.test(typed.trim());
  return isNumber && copies <= MAX_COPIES_PER_LINE ? copies : null;
}

function CopiesForm({
  id,
  name,
  initial,
  isBusy,
  onSubmit,
  onCancel,
}: {
  readonly id: string;
  readonly name: string;
  readonly initial: number;
  readonly isBusy: boolean;
  readonly onSubmit: (quantity: number) => void;
  readonly onCancel: () => void;
}) {
  const t = useTranslations("builder.builds.held");
  const [typed, setTyped] = useState(String(initial));
  const [isWrong, setIsWrong] = useState(false);
  const fieldId = useId();
  const errorId = useId();
  const submit = (event: SyntheticEvent) => {
    event.preventDefault();
    const copies = copiesIn(typed);
    setIsWrong(copies === null);
    if (copies !== null && !isBusy) onSubmit(copies);
  };
  return (
    <form id={id} onSubmit={submit} className="space-y-2">
      <label htmlFor={fieldId} className="block text-xs">
        {t("copiesField", { name })}
      </label>
      <div className="flex flex-wrap items-center gap-2">
        <Input
          id={fieldId}
          autoFocus
          inputMode="numeric"
          autoComplete="off"
          value={typed}
          onChange={(event) => setTyped(event.target.value)}
          aria-invalid={isWrong}
          aria-describedby={isWrong ? errorId : undefined}
          className={cn("w-20 px-3 py-2", TOUCH_MIN_HEIGHT)}
        />
        <Button type="submit" aria-disabled={isBusy}>
          {t("copiesSave")}
        </Button>
        <Button variant="ghost" onClick={onCancel}>
          {t("cancel")}
        </Button>
      </div>
      {isWrong && (
        <ErrorLine id={errorId}>
          {t("copiesWrong", { max: MAX_COPIES_PER_LINE })}
        </ErrorLine>
      )}
    </form>
  );
}
