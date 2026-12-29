"use client";
// One comment with its nested replies — recursive.
import { useState } from "react";
import { useTranslations } from "next-intl";
import { useLinkedItem } from "@/hooks/useLinkedItem";
import { useTimeAgo } from "@/hooks/useTimeAgo";
import type { DeckCommentThread } from "@/lib/community/comments";
import { commentAnchorOf } from "@/lib/community/reports/item-anchor";
import type { WriteFailure } from "@/lib/community/write-failure";
import { CommentForm } from "./CommentForm";
import { HiddenNotice } from "./HiddenNotice";
import { DeleteCommentButton } from "./DeleteCommentButton";
import { ReportButton } from "./ReportButton";
import { UserChip } from "./UserChip";

/** The writes of a thread item; each resolves to why it failed, null once it stuck. */
export interface CommentActions {
  readonly onReply: (
    parentId: string,
    body: string
  ) => Promise<WriteFailure | null>;
  readonly onEdit: (
    commentId: string,
    body: string
  ) => Promise<WriteFailure | null>;
  readonly onDelete: (commentId: string) => Promise<WriteFailure | null>;
}

interface CommentThreadItemProps {
  readonly comment: DeckCommentThread;
  readonly isSignedIn: boolean;
  /** True when the viewer owns the deck — they may delete any comment */
  readonly viewerOwnsDeck: boolean;
  readonly actions: CommentActions;
  /** Where focus goes once a deleted comment has taken its buttons with it. */
  readonly focusAfterDelete: () => HTMLElement | null;
}

export function CommentThreadItem({
  comment,
  isSignedIn,
  viewerOwnsDeck,
  actions,
  focusAfterDelete,
}: CommentThreadItemProps) {
  const t = useTranslations("deck.comments");
  const { timeAgo } = useTimeAgo();
  const linked = useLinkedItem<HTMLLIElement>(commentAnchorOf(comment.id));
  const [mode, setMode] = useState<"read" | "reply" | "edit">("read");
  const [saving, setSaving] = useState(false);

  const canDelete = comment.isAuthor || viewerOwnsDeck;
  const wasEdited = comment.updatedAt !== comment.createdAt;

  /** Runs a write; its form closes once the write stuck, and stays open otherwise. */
  async function run(
    action: () => Promise<WriteFailure | null>
  ): Promise<WriteFailure | null> {
    setSaving(true);
    try {
      const failure = await action();
      if (failure === null) setMode("read");
      return failure;
    } finally {
      setSaving(false);
    }
  }

  return (
    <li {...linked} className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-center gap-2">
        <UserChip {...comment.author} />
        {comment.isDeckOwner && (
          <span className="text-[0.6875rem] px-1.5 py-0.5 rounded border border-[var(--accent)]/40 text-[var(--accent-text)] font-medium">
            {t("ownerBadge")}
          </span>
        )}
        <span className="text-xs text-[var(--text-secondary)]">
          {timeAgo(new Date(comment.createdAt))}
          {wasEdited && ` · ${t("edited")}`}
        </span>
      </div>

      {comment.isHidden && (
        <HiddenNotice target={{ type: "comment", id: comment.id }} />
      )}

      {mode === "edit" ? (
        <CommentForm
          initialValue={comment.body}
          saving={saving}
          submitLabel={t("save")}
          onSubmit={(body) => run(() => actions.onEdit(comment.id, body))}
          onCancel={() => setMode("read")}
        />
      ) : (
        <p className="text-sm text-[var(--text-secondary)] whitespace-pre-wrap wrap-anywhere">
          {comment.body}
        </p>
      )}

      {mode === "read" && (
        <div className="flex flex-wrap items-center gap-3">
          {isSignedIn && !comment.isHidden && (
            <button
              type="button"
              onClick={() => setMode("reply")}
              className="text-xs text-[var(--accent-text)] hover:underline"
            >
              {t("reply")}
            </button>
          )}
          {comment.isAuthor && (
            <button
              type="button"
              onClick={() => setMode("edit")}
              className="text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              {t("edit")}
            </button>
          )}
          {canDelete && (
            <DeleteCommentButton
              comment={comment}
              disabled={saving}
              onDelete={() => actions.onDelete(comment.id)}
              returnFocusFallback={focusAfterDelete}
            />
          )}
          {!comment.isAuthor && (
            <ReportButton target={{ type: "comment", id: comment.id }} />
          )}
        </div>
      )}

      {mode === "reply" && (
        <CommentForm
          saving={saving}
          submitLabel={t("reply")}
          onSubmit={(body) => run(() => actions.onReply(comment.id, body))}
          onCancel={() => setMode("read")}
        />
      )}

      {comment.replies.length > 0 && (
        <ul className="flex flex-col gap-3 list-none m-0 mt-1 pl-4 border-l border-[var(--line)]">
          {comment.replies.map((reply) => (
            <CommentThreadItem
              key={reply.id}
              comment={reply}
              isSignedIn={isSignedIn}
              viewerOwnsDeck={viewerOwnsDeck}
              actions={actions}
              focusAfterDelete={focusAfterDelete}
            />
          ))}
        </ul>
      )}
    </li>
  );
}
