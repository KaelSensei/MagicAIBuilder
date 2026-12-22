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

/**
 * Up/down vote control for a public deck.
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
          "p-1 rounded transition-colors disabled:opacity-40 disabled:cursor-not-allowed",
          tally.viewerVote === 1
            ? "text-green-400 bg-green-500/10"
            : "text-[var(--text-secondary)] hover:text-green-400"
        )}
      >
        <ChevronUp className="w-4 h-4" />
      </button>

      <span
        className={cn(
          "text-sm font-semibold tabular-nums",
          tally.score > 0 && "text-green-400",
          tally.score < 0 && "text-red-400",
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
          "p-1 rounded transition-colors disabled:opacity-40 disabled:cursor-not-allowed",
          tally.viewerVote === -1
            ? "text-red-400 bg-red-500/10"
            : "text-[var(--text-secondary)] hover:text-red-400"
        )}
      >
        <ChevronDown className="w-4 h-4" />
      </button>
    </div>
  );
}
