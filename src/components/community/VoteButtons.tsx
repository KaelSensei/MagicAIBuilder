"use client";
/**
 * Up/down vote control for a public deck: shows the tally, sends the viewer's
 * vote through the community client and adopts the tally the route answers.
 *
 * Community context (UI). A failed vote leaves the tally as it was and is only
 * logged: the control has no error surface of its own. A vote sent too fast
 * (I-38 requirement 5.3) also raises a toast, since the player's next presses
 * would fail too. Not responsible for:
 * the vote rules (`lib/community/votes.ts`) and the request wire format
 * (`lib/community/community-client.ts`).
 */
import { useCallback, useState } from "react";
import { ChevronUp, ChevronDown } from "lucide-react";
import { useTranslations } from "next-intl";
import { TOUCH_MIN_HEIGHT, TOUCH_MIN_WIDTH } from "@/components/ui/target-size";
import { cn } from "@/components/ui/utils";
import { useToastStore } from "@/hooks/useToast";
import { logger } from "@/lib/logger";
import {
  castVote,
  clearVote,
  CommunityApiError,
} from "@/lib/community/community-client";
import type { VoteValue } from "@/lib/community/votes";
import { writeFailureOf } from "@/lib/community/write-failure";

interface VoteButtonsProps {
  readonly deckId: string;
  /**
   * Names both buttons ("Upvote Atraxa counters"): a list shows one control
   * per deck, and a screen reader listing the page's buttons must tell them
   * apart (I-04, AC-04-08; WCAG 2.2 SC 2.4.6).
   */
  readonly deckName: string;
  readonly score: number;
  readonly viewerVote: VoteValue | null;
  /** False for anonymous visitors — the buttons render but prompt to sign in */
  readonly canVote: boolean;
  readonly className?: string;
}

/** Both arrows; the outline is always there, so casting a vote moves nothing. */
const VOTE_BUTTON_CLASS = `inline-flex items-center justify-center rounded border p-1 transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${TOUCH_MIN_HEIGHT} ${TOUCH_MIN_WIDTH}`;

/**
 * Up/down vote control for a public deck. The vote already cast has an outline
 * around its arrow, beside its colour (I-49 requirement 2.5).
 *
 * Clicking the direction already cast clears the vote, which is how every
 * familiar voting UI behaves and avoids needing a separate "remove" affordance.
 */
export function VoteButtons({
  deckId,
  deckName,
  score,
  viewerVote,
  canVote,
  className,
}: VoteButtonsProps) {
  const t = useTranslations("deck.community");
  const tError = useTranslations("common.error");
  const addToast = useToastStore((state) => state.add);
  const [tally, setTally] = useState({ score, viewerVote });
  const [isPending, setIsPending] = useState(false);

  const submit = useCallback(
    async (value: VoteValue) => {
      if (!canVote || isPending) return;
      setIsPending(true);

      const clearing = tally.viewerVote === value;

      try {
        const next = clearing
          ? await clearVote(deckId)
          : await castVote(deckId, value);
        setTally({ score: next.score, viewerVote: next.viewerVote });
      } catch (error) {
        if (writeFailureOf(error) === "rate-limited") {
          addToast("warning", tError("tooManyRequests"));
        }
        // A refusal is the route's answer, so a warning; anything else (the
        // network, a malformed answer) is unexpected and logged as an error.
        if (error instanceof CommunityApiError) {
          logger.warn(`vote failed: ${error.status}`, "VoteButtons");
        } else {
          logger.error("Unexpected error", "VoteButtons", error);
        }
      } finally {
        setIsPending(false);
      }
    },
    [addToast, canVote, deckId, isPending, tally.viewerVote, tError]
  );

  const title = canVote ? undefined : t("signInToVote");

  return (
    <div
      className={cn("flex flex-col items-center gap-0.5", className)}
      title={title}
    >
      <button
        type="button"
        onClick={() => submit(1)}
        disabled={!canVote || isPending}
        aria-label={t("upvoteDeck", { name: deckName })}
        aria-pressed={tally.viewerVote === 1}
        className={cn(
          VOTE_BUTTON_CLASS,
          tally.viewerVote === 1
            ? "border-current bg-[var(--tone-success-fill)] text-[var(--tone-success)]"
            : "border-transparent text-[var(--text-secondary)] hover:text-[var(--tone-success)]"
        )}
      >
        <ChevronUp className="w-4 h-4" />
      </button>

      <span
        className={cn(
          "text-sm font-semibold tabular-nums",
          tally.score > 0 && "text-[var(--tone-success)]",
          tally.score < 0 && "text-[var(--tone-danger)]",
          tally.score === 0 && "text-[var(--text-secondary)]"
        )}
      >
        {tally.score}
      </span>

      <button
        type="button"
        onClick={() => submit(-1)}
        disabled={!canVote || isPending}
        aria-label={t("downvoteDeck", { name: deckName })}
        aria-pressed={tally.viewerVote === -1}
        className={cn(
          VOTE_BUTTON_CLASS,
          tally.viewerVote === -1
            ? "border-current bg-[var(--tone-danger-fill)] text-[var(--tone-danger)]"
            : "border-transparent text-[var(--text-secondary)] hover:text-[var(--tone-danger)]"
        )}
      >
        <ChevronDown className="w-4 h-4" />
      </button>
    </div>
  );
}
