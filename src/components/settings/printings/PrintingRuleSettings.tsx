"use client";
/**
 * Settings → Printings: the player reads, changes, checks and saves their
 * printing rule (I-57 slice 4).
 *
 * The preview follows the choices on screen; only "Save" keeps them. The first
 * box lists what follows the rule and what does not (slice 5): an entry point
 * that starts to follow it moves from one sentence to the other.
 *
 * @module components/settings/printings/PrintingRuleSettings
 */
import { useId, useRef, useState, type SyntheticEvent } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { ErrorLine } from "@/components/ui/ErrorLine";
import {
  ruleOf,
  type PrintingPreferenceAnswer,
  type PrintingPreferenceFields,
} from "@/lib/printing/printing-preference";
import { PrintingPreview } from "./PrintingPreview";
import { PrintingRuleFields } from "./PrintingRuleFields";
import { PrintingRuleSummary } from "./PrintingRuleSummary";
import { savePrintingRule, type SaveAnswer } from "./printing-rule-requests";

const PANEL_CLASS =
  "space-y-3 rounded-[var(--lumen-radius-xl)] border border-[var(--line)] bg-[var(--surface)] p-4 shadow-[var(--lumen-shadow-sm)]";

type SaveState = "idle" | "saving" | SaveAnswer;

/** The rule on screen, and where its save stands. */
function useRuleForm({ isSaved, preference }: PrintingPreferenceAnswer) {
  const [fields, setFields] = useState(preference);
  const [state, setState] = useState<SaveState>("idle");
  const [hasRule, setHasRule] = useState(isSaved);
  const onScreen = useRef(preference);

  function change(next: PrintingPreferenceFields) {
    onScreen.current = next;
    setFields(next);
    // The last answer spoke of the rule before this change.
    setState((current) => (current === "saving" ? current : "idle"));
  }

  async function save(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    if (state === "saving") return;
    setState("saving");
    const answer = await savePrintingRule(fields);
    if (answer === "saved") setHasRule(true);
    // A choice made meanwhile is not saved: "Saved" would be untrue of it.
    const isStale = answer === "saved" && onScreen.current !== fields;
    setState(isStale ? "idle" : answer);
  }

  return { fields, state, hasRule, change, save };
}

/** @param props - the rule as the server read it */
export function PrintingRuleSettings(props: PrintingPreferenceAnswer) {
  const t = useTranslations("settings.printings");
  const { fields, state, hasRule, change, save } = useRuleForm(props);
  const ruleHeadingId = useId();

  return (
    <>
      <div className={PANEL_CLASS}>
        <h2 className="text-base font-semibold text-[var(--text-primary)]">
          {t("reach.title")}
        </h2>
        {(["follows", "notYet", "kept"] as const).map((part) => (
          <p key={part} className="text-sm text-[var(--text-secondary)]">
            {t(`reach.${part}`)}
          </p>
        ))}
      </div>
      <form
        onSubmit={(event) => void save(event)}
        aria-labelledby={ruleHeadingId}
        className={PANEL_CLASS}
      >
        <h2
          id={ruleHeadingId}
          className="text-base font-semibold text-[var(--text-primary)]"
        >
          {t("heading")}
        </h2>
        <PrintingRuleSummary rule={ruleOf(fields)} />
        {!hasRule && (
          <p className="text-sm text-[var(--text-secondary)]">
            {t("isDefault")}
          </p>
        )}
        <PrintingRuleFields fields={fields} onChange={change} />
        <Button type="submit" size="md" disabled={state === "saving"}>
          {t(state === "saving" ? "saving" : "save")}
        </Button>
        {(state === "failed" || state === "signedOut") && (
          <ErrorLine className="text-sm">{t(`notSaved.${state}`)}</ErrorLine>
        )}
        <output className="block text-sm text-[var(--text-primary)]">
          {state === "saved" && t("saved")}
        </output>
      </form>
      <div className={PANEL_CLASS}>
        <PrintingPreview fields={fields} />
      </div>
    </>
  );
}
