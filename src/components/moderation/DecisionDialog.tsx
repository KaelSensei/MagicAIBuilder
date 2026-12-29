"use client";
/**
 * The confirmation of a moderator's decision: it names the item, says what will
 * happen to it, and asks for the ground and the facts its author will read
 * (I-38 requirements 3.1 to 3.3).
 *
 * Community context (ui, moderation). Nothing is preselected: the moderator
 * chooses. A decision that was refused keeps everything they wrote.
 *
 * @module components/moderation/DecisionDialog
 */
import { useId, useState, type SyntheticEvent } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { MODAL_PHONE_SHEET } from "@/components/ui/dialog-layout";
import { Modal } from "@/components/ui/Modal";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { CommunityApiError } from "@/lib/community/community-client-errors";
import { sendDecision } from "@/lib/community/moderation/decision-client";
import {
  DECISION_GROUNDS,
  isDecisionGround,
  MAX_FACTS_LENGTH,
  type DecisionAction,
  type DecisionGround,
  type DecisionRequest,
  type ModeratedTarget,
} from "@/lib/community/moderation/decision-contract";
import type { ReportedItem } from "@/lib/community/reports/report-contract";

const FIELD_CLASS =
  "mt-1.5 w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-base text-[var(--text-primary)] sm:text-sm";

/** What is about to be decided. */
export interface PendingDecision {
  readonly action: DecisionAction;
  readonly target: ModeratedTarget;
  readonly item: ReportedItem;
  /** The waiting reports the moderator has read; none for a restore. */
  readonly reportIds: readonly string[];
}

interface DecisionDialogProps {
  readonly pending: PendingDecision;
  readonly onClose: () => void;
  /** The decision is stored, by this moderator or by another one just before. */
  readonly onDecided: () => void;
}

/** Why the decision was not stored. */
type Refusal = "own" | "missing" | "blank" | "failed";

function refusalOf(error: unknown): Refusal {
  if (!(error instanceof CommunityApiError)) return "failed";
  if (error.status === 403) return "own";
  return error.status === 404 ? "missing" : "failed";
}

/** The item, named and quoted as in the queue, and what the action does to it. */
function DecidedItem({ pending }: { readonly pending: PendingDecision }) {
  const t = useTranslations("deck.moderation");
  const { action, target, item } = pending;
  return (
    <div className="space-y-2 text-sm">
      <p className="font-semibold wrap-anywhere">{item.name}</p>
      <p className="text-xs text-[var(--text-secondary)]">
        {t(`kinds.${target.type}`)}
        {" · "}
        {t("author", { author: item.authorLabel ?? t("unknown") })}
      </p>
      {item.text === null ? null : (
        <blockquote className="max-h-32 overflow-y-auto border-l-2 border-[var(--line)] pl-3 whitespace-pre-wrap wrap-anywhere">
          {item.text}
        </blockquote>
      )}
      <p className="text-[var(--text-secondary)]">
        {action === "hide"
          ? t(`decision.hideEffect.${target.type}`)
          : t("decision.restoreEffect")}
      </p>
    </div>
  );
}

/** The two grounds of a restriction, as the report form words them. */
function GroundField({
  ground,
  onChoose,
}: {
  readonly ground: DecisionGround | null;
  readonly onChoose: (ground: DecisionGround) => void;
}) {
  const t = useTranslations("deck.moderation.decision");
  const tReport = useTranslations("deck.report.categories");
  return (
    <label className="block text-sm text-[var(--text-secondary)]">
      {t("ground")}
      <select
        required
        value={ground ?? ""}
        onChange={(event) => {
          if (isDecisionGround(event.target.value))
            onChoose(event.target.value);
        }}
        className={`${FIELD_CLASS} ${TOUCH_MIN_HEIGHT}`}
      >
        <option value="" disabled>
          {t("chooseGround")}
        </option>
        {DECISION_GROUNDS.map((value) => (
          <option key={value} value={value}>
            {tReport(value)}
          </option>
        ))}
      </select>
    </label>
  );
}

/** The decision to send, or null while the ground of a restriction is missing. */
function requestOf(
  { action, target, reportIds }: PendingDecision,
  ground: DecisionGround | null,
  facts: string
): DecisionRequest | null {
  if (action === "restore") return { action, target, facts };
  return ground === null ? null : { action, target, ground, facts, reportIds };
}

function DecisionForm({ pending, onClose, onDecided }: DecisionDialogProps) {
  const t = useTranslations("deck.moderation.decision");
  const [ground, setGround] = useState<DecisionGround | null>(null);
  const [facts, setFacts] = useState("");
  const [sending, setSending] = useState(false);
  const [refusal, setRefusal] = useState<Refusal | null>(null);
  const factsId = useId();
  const { action } = pending;

  const submit = async (event: SyntheticEvent) => {
    event.preventDefault();
    const written = facts.trim();
    const request = requestOf(pending, ground, written);
    if (request === null || sending) return;
    setRefusal(written === "" ? "blank" : null);
    if (written === "") return;

    setSending(true);
    try {
      await sendDecision(request);
      onDecided();
    } catch (error) {
      setRefusal(refusalOf(error));
      setSending(false);
    }
  };

  return (
    <form onSubmit={(event) => void submit(event)} className="space-y-4 p-5">
      <DecidedItem pending={pending} />
      {action === "hide" ? (
        <GroundField ground={ground} onChoose={setGround} />
      ) : null}
      <div>
        <label
          htmlFor={factsId}
          className="block text-sm text-[var(--text-secondary)]"
        >
          {t(`facts.${action}`)}
        </label>
        <textarea
          id={factsId}
          required
          rows={4}
          maxLength={MAX_FACTS_LENGTH}
          value={facts}
          onChange={(event) => setFacts(event.target.value)}
          aria-describedby={`${factsId}-hint`}
          className={FIELD_CLASS}
        />
        <p
          id={`${factsId}-hint`}
          className="mt-1 text-xs text-[var(--text-secondary)]"
        >
          {t("factsHint")}
        </p>
      </div>
      {refusal === null ? null : (
        <p role="alert" className="text-sm text-[var(--tone-danger)]">
          {t(`refusals.${refusal}`)}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="secondary" onClick={onClose}>
          {t("cancel")}
        </Button>
        <Button type="submit" disabled={sending}>
          {sending ? t("sending") : t(`confirm.${action}`)}
        </Button>
      </div>
    </form>
  );
}

/** The confirmation, open for as long as it is mounted. */
export function DecisionDialog(props: DecisionDialogProps) {
  const t = useTranslations("deck.moderation.decision");
  const { action, target } = props.pending;
  return (
    <Modal
      open
      onClose={props.onClose}
      title={t(`title.${action}.${target.type}`)}
      maxWidth="max-w-md"
      className={MODAL_PHONE_SHEET}
    >
      <DecisionForm {...props} />
    </Modal>
  );
}
