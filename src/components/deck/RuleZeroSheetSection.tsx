"use client";

/**
 * Opens, loads and saves one deck's private Rule 0 sheet (I-15 slice 1).
 *
 * Deck building, ui, mounted from the deck details panel. The sheet is not
 * fetched until the player opens it. A signed-out response asks them to sign
 * in and does not show a form that would fail. The requests, and the phase
 * each answer leads to, live in `rule-zero-sheet-requests.ts`.
 *
 * @module deck/RuleZeroSheetSection
 */
import { useState } from "react";
import { useTranslations } from "next-intl";
import { RuleZeroSheetEditor } from "@/components/deck/RuleZeroSheetEditor";
import {
  loadSheet,
  saveSheet,
  type SheetPhase,
} from "@/components/deck/rule-zero-sheet-requests";
import type { CalculatedBracketColumn } from "@/lib/rule-zero/calculated-column";
import type { RuleZeroSheetDraft } from "@/lib/rule-zero/sheet";

interface RuleZeroSheetSectionProps {
  /** The deck whose sheet this is. */
  readonly deckId: string;
  /** The calculated bracket shown beside the declared speed. */
  readonly calculated?: CalculatedBracketColumn;
}

/** The disclosure the deck details panel shows for the rule 0 sheet. */
export function RuleZeroSheetSection({
  deckId,
  calculated,
}: RuleZeroSheetSectionProps) {
  const t = useTranslations("ruleZero");
  const [load, setLoad] = useState<SheetPhase>({ kind: "closed" });

  async function toggle() {
    if (load.kind !== "closed") {
      setLoad({ kind: "closed" });
      return;
    }
    setLoad({ kind: "loading" });
    setLoad(await loadSheet(deckId));
  }

  async function save(draft: RuleZeroSheetDraft) {
    if (load.kind !== "ready") return;
    setLoad({ ...load, saving: true, problem: null, saved: false });
    const next = await saveSheet(deckId, load.id, draft);
    setLoad(
      next.kind === "ready"
        ? next
        : { ...load, saving: false, problem: "unavailable", saved: false }
    );
  }

  return (
    <section className="border-t border-[var(--border)]">
      <button
        type="button"
        className="w-full px-3 py-2 text-left text-sm font-medium text-[var(--text-primary)]"
        aria-expanded={load.kind !== "closed"}
        onClick={() => void toggle()}
      >
        {t("open")}
      </button>
      {load.kind === "loading" ? (
        <p className="px-3 pb-3 text-sm">{t("loading")}</p>
      ) : null}
      {load.kind === "sign-in" ? (
        <p className="px-3 pb-3 text-sm">{t("signIn")}</p>
      ) : null}
      {load.kind === "invalid" ? (
        <p className="px-3 pb-3 text-sm">{t("unavailable")}</p>
      ) : null}
      {load.kind === "ready" ? (
        <RuleZeroSheetEditor
          initial={load.draft}
          empty={load.id === null}
          saving={load.saving}
          problem={load.problem}
          saved={load.saved}
          calculated={calculated}
          onSave={(draft) => void save(draft)}
        />
      ) : null}
    </section>
  );
}
