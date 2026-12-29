"use client";

/**
 * Opens, loads and saves one deck's private Rule 0 sheet (I-15 slice 1).
 *
 * Deck building, ui, mounted from the deck details panel. The sheet is not
 * fetched until the player opens it. A signed-out response asks them to sign
 * in and does not show a form that would fail. A load that fails says so and
 * offers to load again; it never claims a save failed, since nothing was
 * saved. The requests, and the phase each answer leads to, live in
 * `rule-zero-sheet-requests.ts`.
 *
 * @module deck/RuleZeroSheetSection
 */
import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import {
  RuleZeroSheetEditorSlot,
  ruleZeroSheetEditorCode,
} from "@/components/deck/RuleZeroSheetEditorSlot";
import {
  loadSheet,
  saveSheet,
  type SheetPhase,
} from "@/components/deck/rule-zero-sheet-requests";
import { useWarmUpWhenIdle } from "@/hooks/useOnDemandPart";
import type { Deck } from "@/lib/deck/types";
import type { CalculatedBracketColumn } from "@/lib/rule-zero/calculated-column";
import type { RuleZeroSheetDraft } from "@/lib/rule-zero/sheet";

/**
 * The `ruleZero` message the status line reads in each phase, or null where
 * there is no line: closed shows nothing, and ready shows the editor, which
 * has its own status line for saves.
 */
const STATUS_KEY: Readonly<
  Record<SheetPhase["kind"], "loading" | "signIn" | "loadFailed" | null>
> = {
  closed: null,
  loading: "loading",
  "sign-in": "signIn",
  "load-failed": "loadFailed",
  ready: null,
};

interface RuleZeroSheetSectionProps {
  /** The deck whose sheet this is, as the builder holds it. */
  readonly deck: Deck;
  /** The calculated bracket shown beside the declared speed. */
  readonly calculated?: CalculatedBracketColumn;
}

/** The disclosure the deck details panel shows for the rule 0 sheet. */
export function RuleZeroSheetSection({
  deck,
  calculated,
}: RuleZeroSheetSectionProps) {
  useWarmUpWhenIdle(ruleZeroSheetEditorCode);
  const t = useTranslations("ruleZero");
  const [load, setLoad] = useState<SheetPhase>({ kind: "closed" });
  const statusKey = STATUS_KEY[load.kind];

  async function fetchSheet() {
    setLoad({ kind: "loading" });
    setLoad(await loadSheet(deck.id));
  }

  async function toggle() {
    if (load.kind !== "closed") {
      setLoad({ kind: "closed" });
      return;
    }
    await fetchSheet();
  }

  async function save(draft: RuleZeroSheetDraft) {
    if (load.kind !== "ready") return;
    setLoad({ ...load, saving: true, problem: null, saved: false });
    const next = await saveSheet(deck.id, load.id, draft);
    setLoad(
      next.kind === "ready"
        ? next
        : { ...load, saving: false, problem: "unavailable", saved: false }
    );
  }

  return (
    <section className="border-t border-[var(--line)]">
      <button
        type="button"
        className="w-full px-3 py-2 text-left text-sm font-medium text-[var(--text-primary)]"
        aria-expanded={load.kind !== "closed"}
        onClick={() => void toggle()}
      >
        {t("open")}
      </button>
      {statusKey === null ? null : (
        <div className="space-y-2 px-3 pb-3">
          {/* A native <output> is a polite status (Sonar S6819), as in the
              editor. One element carries the loading line and the outcome,
              so a failure is announced when its text replaces the loading
              line, after Try again as on the first open. */}
          <p className="text-sm">
            <output>{t(statusKey)}</output>
          </p>
          {load.kind === "load-failed" ? (
            <Button
              type="button"
              variant="secondary"
              onClick={() => void fetchSheet()}
            >
              {t("retry")}
            </Button>
          ) : null}
        </div>
      )}
      {load.kind === "ready" ? (
        <RuleZeroSheetEditorSlot
          initial={load.draft}
          empty={load.id === null}
          saving={load.saving}
          problem={load.problem}
          saved={load.saved}
          calculated={calculated}
          deck={deck}
          onSave={(draft) => void save(draft)}
        />
      ) : null}
    </section>
  );
}
