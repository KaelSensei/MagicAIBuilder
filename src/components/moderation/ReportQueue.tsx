"use client";
/**
 * The moderators' queue: every reported item that waits, whatever its kind,
 * with all its reports; a moderator closes them together as reviewed or
 * dismissed, or hides the item, which closes them with it.
 *
 * Community context (ui, moderation). Reads and writes through
 * `report-client.ts`; `DecisionDialog` sends the decision to hide. Not
 * responsible for: who may moderate (`lib/auth/require-moderator.ts`).
 *
 * @module components/moderation/ReportQueue
 */
import { useCallback, useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Check, Loader2, ShieldX } from "lucide-react";
import { useTranslations } from "next-intl";
import { StatusIcon } from "@/components/ui/StatusIcon";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { CommunityApiError } from "@/lib/community/community-client-errors";
import {
  closeReportCase,
  fetchReportQueue,
} from "@/lib/community/reports/report-client";
import { moderatedTargetOf } from "@/lib/community/moderation/decision-contract";
import type {
  ReportCase,
  ReportDecision,
} from "@/lib/community/reports/report-contract";
import { DecisionDialog, type PendingDecision } from "./DecisionDialog";
import { HIDDEN_ITEMS_KEY } from "./HiddenItems";
import { ReportCaseCard } from "./ReportCaseCard";

type QueueState = "loading" | "ready" | "forbidden" | "error";

/** The one name of a case: its item. */
function caseKeyOf({ target }: ReportCase): string {
  return `${target.type}:${target.id}`;
}

/** The queue's cases, their state, and the closing of one. */
function useReportQueue() {
  const [cases, setCases] = useState<readonly ReportCase[]>([]);
  const [state, setState] = useState<QueueState>("loading");
  const [closingKey, setClosingKey] = useState<string | null>(null);

  const load = useCallback(async () => {
    setState("loading");
    try {
      setCases((await fetchReportQueue()).cases);
      setState("ready");
    } catch (error) {
      const forbidden =
        error instanceof CommunityApiError && error.status === 403;
      setState(forbidden ? "forbidden" : "error");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  /** Takes a decided case off the list, or reads it again while reports wait. */
  const settle = async (decided: ReportCase) => {
    // An item with more reports than the queue lists still waits.
    if (decided.reportCount > decided.reports.length) await load();
    else
      setCases((current) =>
        current.filter((waiting) => caseKeyOf(waiting) !== caseKeyOf(decided))
      );
  };

  const close = async (closed: ReportCase, decision: ReportDecision) => {
    setClosingKey(caseKeyOf(closed));
    try {
      await closeReportCase(
        closed.reports.map(({ id }) => id),
        decision
      );
      await settle(closed);
    } catch {
      setState("error");
    } finally {
      setClosingKey(null);
    }
  };

  return { cases, state, closingKey, load, close, settle };
}

/** The queue could not be read or changed, with the way to read it again. */
function QueueFailure({ onRetry }: { readonly onRetry: () => void }) {
  const t = useTranslations("deck.moderation");
  return (
    <div
      role="alert"
      className="flex items-center gap-2 rounded-lg border border-[var(--tone-danger-border)] bg-[var(--tone-danger-fill)] px-4 py-3 text-sm text-[var(--tone-danger)]"
    >
      <StatusIcon status="error" />
      <span>{t("failed")}</span>
      <button
        type="button"
        onClick={onRetry}
        className={`ml-auto font-semibold hover:underline ${TOUCH_MIN_HEIGHT}`}
      >
        {t("retry")}
      </button>
    </div>
  );
}

/** Nothing waits. */
function EmptyQueue() {
  const t = useTranslations("deck.moderation");
  return (
    <div className="py-16 text-center">
      <Check
        className="mx-auto mb-3 h-7 w-7 text-[var(--tone-success)]"
        aria-hidden="true"
      />
      <h2 className="font-semibold">{t("emptyTitle")}</h2>
      <p className="mt-1 text-sm text-[var(--text-secondary)]">
        {t("emptyDescription")}
      </p>
    </div>
  );
}

/** The decision to hide a case's item, from the case as it was read. */
function hidingOf({
  target,
  item,
  reports,
}: ReportCase): PendingDecision | null {
  const moderated = moderatedTargetOf(target);
  return (
    item &&
    moderated && {
      action: "hide",
      target: moderated,
      item,
      reportIds: reports.map(({ id }) => id),
    }
  );
}

/** Moderator-only queue of the private reports about public content. */
export function ReportQueue() {
  const t = useTranslations("deck.moderation");
  const { cases, state, closingKey, load, close, settle } = useReportQueue();
  const [hiding, setHiding] = useState<ReportCase | null>(null);
  const queryClient = useQueryClient();
  const pending = hiding && hidingOf(hiding);

  if (state === "loading")
    return (
      <div className="flex items-center gap-2 text-sm text-[var(--text-secondary)]">
        <Loader2
          className="h-4 w-4 animate-spin motion-reduce:animate-none"
          aria-hidden="true"
        />
        {t("loading")}
      </div>
    );
  if (state === "forbidden")
    return (
      <div className="flex items-center gap-3 rounded-lg border border-[var(--line)] bg-[var(--surface)] p-5">
        <ShieldX
          className="h-5 w-5 text-[var(--tone-danger)]"
          aria-hidden="true"
        />
        <p>{t("forbidden")}</p>
      </div>
    );

  return (
    <div className="space-y-4">
      {state === "error" && <QueueFailure onRetry={() => void load()} />}
      {cases.length === 0 && state === "ready" ? (
        <EmptyQueue />
      ) : (
        <ul className="divide-y divide-[var(--line)] border-y border-[var(--line)] empty:hidden">
          {cases.map((reported) => (
            <ReportCaseCard
              key={caseKeyOf(reported)}
              reported={reported}
              closing={closingKey === caseKeyOf(reported)}
              onClose={(decision) => void close(reported, decision)}
              onHide={() => setHiding(reported)}
            />
          ))}
        </ul>
      )}
      {hiding && pending ? (
        <DecisionDialog
          pending={pending}
          onClose={() => setHiding(null)}
          onDecided={() => {
            setHiding(null);
            void settle(hiding);
            void queryClient.invalidateQueries({ queryKey: HIDDEN_ITEMS_KEY });
          }}
        />
      ) : null}
    </div>
  );
}
