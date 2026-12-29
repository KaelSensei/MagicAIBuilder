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
import { useId, useState } from "react";
import { useTranslations } from "next-intl";
import {
  ruleOf,
  type PrintingPreferenceAnswer,
} from "@/lib/printing/printing-preference";
import { PANEL_CLASS } from "./panel-class";
import { PrintingPreview } from "./PrintingPreview";
import { PrintingRuleFields } from "./PrintingRuleFields";
import { PrintingRuleSummary } from "./PrintingRuleSummary";
import { savePrintingRule } from "./printing-rule-requests";
import { SaveRuleButton } from "./SaveRuleButton";
import { useSavedChoice } from "./use-saved-choice";

/** @param props - the rule as the server read it */
export function PrintingRuleSettings(props: PrintingPreferenceAnswer) {
  const t = useTranslations("settings.printings");
  const [hasRule, setHasRule] = useState(props.isSaved);
  const {
    choice: fields,
    state,
    change,
    submit,
  } = useSavedChoice(props.preference, async (rule) => {
    const answer = await savePrintingRule(rule);
    if (answer === "saved") setHasRule(true);
    return answer;
  });
  const ruleHeadingId = useId();

  return (
    <>
      <div className={PANEL_CLASS}>
        <h2 className="text-base font-semibold text-[var(--text-primary)]">
          {t("reach.title")}
        </h2>
        {(["follows", "ownRule", "notYet", "kept"] as const).map((part) => (
          <p key={part} className="text-sm text-[var(--text-secondary)]">
            {t(`reach.${part}`)}
          </p>
        ))}
      </div>
      <form
        onSubmit={(event) => void submit(event)}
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
        <SaveRuleButton
          state={state}
          words={{
            saved: t("saved"),
            failed: t("notSaved.failed"),
            signedOut: t("notSaved.signedOut"),
          }}
        />
      </form>
      <div className={PANEL_CLASS}>
        <PrintingPreview fields={fields} />
      </div>
    </>
  );
}
