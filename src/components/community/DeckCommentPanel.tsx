"use client";
/**
 * Threaded comment stream on a public deck page: the count, the sort toggle,
 * the form to post, and the threads with their reply, edit and delete actions.
 *
 * Community context (ui). Reads the stream through `useRemoteResource` and the
 * typed community client (`fetchDeckComments`), writes through `postComment`,
 * `editComment` and `deleteComment`, and reloads the stream after every write.
 * Not responsible for: who may edit or delete a comment, which the route
 * enforces (the thread items only hide the buttons); the request shapes and
 * the 15 s read timeout, which the client owns.
 */
import { useCallback, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { ArrowDownUp } from "lucide-react";
import { useRemoteResource } from "@/hooks/useRemoteResource";
import {
  deleteComment,
  editComment,
  fetchDeckComments,
  postComment,
} from "@/lib/community/community-client";
import {
  writeFailureOf,
  type WriteFailure,
} from "@/lib/community/write-failure";
import { CommentForm } from "./CommentForm";
import { CommentThreadItem, type CommentActions } from "./CommentThreadItem";

interface DeckCommentPanelProps {
  readonly deckId: string;
  /** True when the viewer owns this deck — they may delete any comment. */
  readonly isOwner: boolean;
  readonly isSignedIn: boolean;
}

/** The viewer's comment writes as the form and the thread items use them. */
interface CommentWrites {
  /** A write or the reload that follows it is in flight. */
  readonly saving: boolean;
  /** Posts a top-level comment; resolves to why it failed, null once it stuck. */
  readonly post: (body: string) => Promise<WriteFailure | null>;
  /** Reply, edit and delete, for the thread items. */
  readonly actions: CommentActions;
}

/**
 * Sends the viewer's comment writes and reloads the stream after each one.
 * Unlike the ratings panel, a write resolves only once the reload has landed,
 * so a thread item keeps its form open and disabled until the stream shows
 * the change, as the panel always did. The form or the item that sent a write
 * says why it failed.
 */
function useCommentWrites(
  deckId: string,
  reload: () => Promise<void>
): CommentWrites {
  const [saving, setSaving] = useState(false);

  async function write(
    send: () => Promise<unknown>
  ): Promise<WriteFailure | null> {
    setSaving(true);
    try {
      await send();
      // `reload` never rejects: a failed read shows in the resource's status.
      await reload();
      return null;
    } catch (error) {
      return writeFailureOf(error);
    } finally {
      setSaving(false);
    }
  }

  return {
    saving,
    post: (body) => write(() => postComment(deckId, body)),
    actions: {
      onReply: (parentId, body) =>
        write(() => postComment(deckId, body, parentId)),
      onEdit: (commentId, body) =>
        write(() => editComment(deckId, commentId, body)),
      onDelete: (commentId) => write(() => deleteComment(deckId, commentId)),
    },
  };
}

/**
 * Shown when the stream could not be read and nothing is on screen yet. A
 * failed read has to be *visible*: the body renders only once `data` is set,
 * so a swallowed failure looked exactly like a deck nobody had commented on,
 * and never recovered.
 */
function CommentsLoadFailed({ onRetry }: { readonly onRetry: () => void }) {
  const t = useTranslations("deck.comments");
  const tCommon = useTranslations("common");
  return (
    <div className="flex flex-wrap items-center gap-3">
      <p className="text-sm text-[var(--text-secondary)]">{t("loadFailed")}</p>
      <button
        type="button"
        onClick={onRetry}
        className="text-xs px-2 py-1 rounded border border-[var(--line)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border)] transition-colors"
      >
        {tCommon("error.retry")}
      </button>
    </div>
  );
}

/**
 * The comment stream of one public deck. Signed-out viewers read it and are
 * invited to sign in; signed-in viewers may post and reply, edit or delete
 * their own comments, and the deck's owner may delete any comment.
 */
export function DeckCommentPanel({
  deckId,
  isOwner,
  isSignedIn,
}: DeckCommentPanelProps) {
  const t = useTranslations("deck.comments");
  const loadComments = useCallback(() => fetchDeckComments(deckId), [deckId]);
  const { data, status, reload } = useRemoteResource(loadComments);
  const writes = useCommentWrites(deckId, reload);
  // The API serves newest first; replies inside a thread stay chronological
  // either way — only the top-level order flips.
  const [newestFirst, setNewestFirst] = useState(true);
  const panelTitle = useRef<HTMLHeadingElement>(null);
  const panelTitleElement = useCallback(() => panelTitle.current, []);

  const orderedComments = useMemo(() => {
    if (!data) return [];
    return newestFirst ? data.comments : [...data.comments].reverse();
  }, [data, newestFirst]);

  return (
    <section className="flex flex-col gap-4 border-t border-[var(--line)] pt-6">
      <header className="flex flex-wrap items-center gap-3">
        <h2
          ref={panelTitle}
          tabIndex={-1}
          className="text-base font-semibold text-[var(--text-primary)]"
        >
          {t("title")}
        </h2>
        {data && (
          <span className="text-sm text-[var(--text-secondary)]">
            {t("count", { count: data.count })}
          </span>
        )}
        {data && data.comments.length > 1 && (
          <button
            type="button"
            onClick={() => setNewestFirst((v) => !v)}
            className="ml-auto flex items-center gap-1.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
          >
            <ArrowDownUp className="w-3 h-3" aria-hidden="true" />
            {newestFirst ? t("sortNewest") : t("sortOldest")}
          </button>
        )}
      </header>

      {status === "failed" && !data && (
        <CommentsLoadFailed onRetry={() => void reload()} />
      )}

      {data && (
        <>
          {isSignedIn ? (
            <CommentForm
              saving={writes.saving}
              submitLabel={t("post")}
              onSubmit={writes.post}
            />
          ) : (
            <p className="text-sm text-[var(--text-secondary)]">
              {t("signInToComment")}
            </p>
          )}

          {data.comments.length === 0 ? (
            <p className="text-sm text-[var(--text-secondary)]">{t("empty")}</p>
          ) : (
            <ul className="flex flex-col gap-4 list-none p-0 m-0 border-t border-[var(--line)] pt-4">
              {orderedComments.map((comment) => (
                <CommentThreadItem
                  key={comment.id}
                  comment={comment}
                  isSignedIn={isSignedIn}
                  viewerOwnsDeck={isOwner}
                  actions={writes.actions}
                  focusAfterDelete={panelTitleElement}
                />
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}
