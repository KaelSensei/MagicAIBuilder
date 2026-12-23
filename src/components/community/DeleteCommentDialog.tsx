"use client";
/**
 * Asks before a comment is deleted: shows the comment, and says that its
 * replies go with it when it has some (the database deletes them in cascade).
 *
 * Community context (ui). Mount it when it is asked for. A refused delete is
 * told in the dialog, which stays open for another try.
 *
 * @module components/community/DeleteCommentDialog
 */
import { useTranslations } from "next-intl";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useConfirmedAction } from "@/hooks/useConfirmedAction";
import type { DeckCommentThread } from "@/lib/community/comments";
import type { WriteFailure } from "@/lib/community/write-failure";
import { WriteFailureLine } from "./WriteFailureLine";

/** The comment asked about, and what its deletion calls. */
export interface DeleteCommentDialogProps {
  readonly comment: Pick<DeckCommentThread, "body" | "replies">;
  /** Deletes the comment; answers null once it is gone, or why it is not. */
  readonly onDelete: () => Promise<WriteFailure | null>;
  readonly onClose: () => void;
  /** Where focus goes once the comment, and its Delete button, are gone. */
  readonly returnFocusFallback: () => HTMLElement | null;
}

/** The question before a comment is deleted. */
export function DeleteCommentDialog({
  comment,
  onDelete,
  onClose,
  returnFocusFallback,
}: DeleteCommentDialogProps) {
  const t = useTranslations("dialogs");
  const tComments = useTranslations("deck.comments");
  const { busy, failure, confirm } = useConfirmedAction(onDelete, onClose);

  return (
    <ConfirmDialog
      open
      title={t("comment.title")}
      confirmLabel={busy ? t("deleting") : t("delete")}
      busy={busy}
      failure={
        <WriteFailureLine failure={failure} failedText={tComments("failed")} />
      }
      onConfirm={() => void confirm()}
      onClose={onClose}
      returnFocusFallback={returnFocusFallback}
    >
      <blockquote className="line-clamp-3 border-l-2 border-[var(--line)] pl-3 [overflow-wrap:anywhere]">
        {comment.body}
      </blockquote>
      <p>
        {comment.replies.length > 0
          ? t("comment.withReplies")
          : t("irreversible")}
      </p>
    </ConfirmDialog>
  );
}
