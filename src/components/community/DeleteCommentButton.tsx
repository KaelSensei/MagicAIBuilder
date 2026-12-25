"use client";
/**
 * The Delete button of a comment, and the question it asks first.
 *
 * Community context (ui). The question and its window (`Modal`) are in a chunk
 * of their own: the public deck page has no room for a window in its first
 * load, and most of its readers can delete no comment. The chunk loads once
 * the page is idle, and only where this button is shown, so a press usually
 * finds it there. After a failed load, a press tries again.
 *
 * @module components/community/DeleteCommentButton
 */
import { useState } from "react";
import { useTranslations } from "next-intl";
import { OnDemandLoadStatus } from "@/components/ui/OnDemandLoadStatus";
import { useOnDemandPart, useWarmUpWhenIdle } from "@/hooks/useOnDemandPart";
import { onDemandPart } from "@/lib/async/on-demand-part";
import type { DeleteCommentDialogProps } from "./DeleteCommentDialog";

/** The question's code, in a chunk of its own. */
const deleteCommentCode = onDemandPart("DeleteCommentDialog", () =>
  import("./DeleteCommentDialog").then((module) => module.DeleteCommentDialog)
);

interface DeleteCommentButtonProps extends Omit<
  DeleteCommentDialogProps,
  "onClose"
> {
  /** Another write of this comment is on its way. */
  readonly disabled: boolean;
  /** The question's code; a test passes one it settles by hand. */
  readonly code?: typeof deleteCommentCode;
}

/** Asks before the comment is deleted. */
export function DeleteCommentButton({
  disabled,
  code = deleteCommentCode,
  ...question
}: DeleteCommentButtonProps) {
  const t = useTranslations("deck.comments");
  const [asking, setAsking] = useState(false);
  useWarmUpWhenIdle(code);
  const dialog = useOnDemandPart(code, asking);

  const ask = () => {
    setAsking(true);
    // After a failure the question is still wanted, so only this loads it again.
    void code.load();
  };

  return (
    <>
      <button
        type="button"
        disabled={disabled}
        onClick={ask}
        aria-haspopup="dialog"
        aria-busy={asking && dialog.status === "loading"}
        className="text-xs text-[var(--text-secondary)] hover:text-[var(--tone-danger)] disabled:opacity-50"
      >
        {t("delete")}
      </button>
      {asking ? <OnDemandLoadStatus status={dialog.status} /> : null}
      {asking && dialog.status === "ready" ? (
        <dialog.value {...question} onClose={() => setAsking(false)} />
      ) : null}
    </>
  );
}
