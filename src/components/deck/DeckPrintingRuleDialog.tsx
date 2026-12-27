"use client";
/**
 * The dialog that gives a deck a printing rule of its own, or gives it back to its player's (I-57
 * slice 10, requirements 5.1 and 5.3).
 *
 * Deck building (ui), loaded on demand by `DeckPrintingRuleSlot`. The choices that make a rule are
 * those of Settings → Printings. Saving changes no card of the deck, and the dialog says so.
 *
 * @module deck/DeckPrintingRuleDialog
 */
import { useId, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { PrintingRuleFields } from "@/components/settings/printings/PrintingRuleFields";
import {
  PrintingRuleSummary,
  useRuleSentence,
} from "@/components/settings/printings/PrintingRuleSummary";
import { SaveRuleButton } from "@/components/settings/printings/SaveRuleButton";
import { useSavedChoice } from "@/components/settings/printings/use-saved-choice";
import { Button } from "@/components/ui/Button";
import {
  DIALOG_FOOTER,
  MODAL_PHONE_SHEET,
} from "@/components/ui/dialog-layout";
import { ErrorLine } from "@/components/ui/ErrorLine";
import { Modal } from "@/components/ui/Modal";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { cn } from "@/components/ui/utils";
import {
  useDeckPrintingRules,
  useKeepDeckPrintingRules,
} from "@/hooks/useDeckPrintingRules";
import { Link } from "@/i18n/navigation";
import type { DeckPrintingRules } from "@/lib/printing/deck-printing-rule";
import { saveDeckPrintingRule } from "@/lib/printing/deck-printing-rule-requests";
import {
  preferenceOf,
  ruleOf,
  type PrintingPreferenceFields,
} from "@/lib/printing/printing-preference";
import { DEFAULT_PRINTING_RULE } from "@/lib/printing/printing-rule";

interface DeckPrintingRuleDialogProps {
  readonly deckId: string;
  readonly onClose: () => void;
}

/** Open for as long as it is mounted. */
export function DeckPrintingRuleDialog({
  deckId,
  onClose,
}: DeckPrintingRuleDialogProps) {
  const t = useTranslations("deck.ownPrintingRule");
  const { data: rules, isError, refetch } = useDeckPrintingRules(deckId);
  return (
    <Modal
      open
      onClose={onClose}
      title={t("title")}
      className={MODAL_PHONE_SHEET}
    >
      <div className="space-y-4 px-5 pt-4 text-sm text-[var(--text-secondary)]">
        {rules && <RuleForm deckId={deckId} rules={rules} />}
        {!rules && isError && (
          <div className="space-y-3 pb-5">
            <ErrorLine className="text-sm">{t("notRead")}</ErrorLine>
            <Button variant="secondary" onClick={() => void refetch()}>
              {t("retry")}
            </Button>
          </div>
        )}
        {!rules && !isError && (
          <output className="block pb-5">{t("inForce.loading")}</output>
        )}
      </div>
    </Modal>
  );
}

/** The two rules a deck can follow, and the choices of its own, kept while the other is picked. */
interface RuleChoice {
  readonly isOwn: boolean;
  readonly fields: PrintingPreferenceFields;
}

function RuleForm({
  deckId,
  rules,
}: {
  readonly deckId: string;
  readonly rules: DeckPrintingRules;
}) {
  const t = useTranslations("deck.ownPrintingRule");
  const keep = useKeepDeckPrintingRules(deckId);
  const { choice, state, change, submit } = useSavedChoice<RuleChoice>(
    {
      isOwn: rules.deck !== null,
      // A first rule of its own starts from the player's, which it stands in for.
      fields:
        rules.deck ?? rules.account ?? preferenceOf(DEFAULT_PRINTING_RULE),
    },
    async ({ isOwn, fields }) => {
      const deck = isOwn ? fields : null;
      const answer = await saveDeckPrintingRule(deckId, deck);
      if (answer === "saved") await keep({ deck, account: rules.account });
      return answer;
    }
  );
  const { isOwn, fields } = choice;
  return (
    <form
      onSubmit={(event) => void submit(event)}
      aria-label={t("title")}
      className="space-y-4"
    >
      <p>{t("intro")}</p>
      <RuleInForceChoice
        account={rules.account}
        isOwn={isOwn}
        onChange={(next) => change({ isOwn: next, fields })}
      />
      {isOwn && (
        <div className="space-y-4 border-l border-[var(--line)] pl-4">
          <PrintingRuleSummary rule={ruleOf(fields)} />
          <PrintingRuleFields
            fields={fields}
            onChange={(next) => change({ isOwn, fields: next })}
          />
        </div>
      )}
      <p>{t("kept")}</p>
      <div
        className={cn(
          DIALOG_FOOTER,
          "-mx-5 space-y-2 border-t border-[var(--line)] px-5 py-3"
        )}
      >
        <SaveRuleButton
          state={state}
          words={{
            saved: t(isOwn ? "saved.deck" : "saved.account"),
            failed: t("notSaved.failed"),
            signedOut: t("notSaved.signedOut"),
          }}
        />
      </div>
    </form>
  );
}

/** The player's rule, said in words, or one for this deck only. */
function RuleInForceChoice({
  account,
  isOwn,
  onChange,
}: {
  readonly account: PrintingPreferenceFields | null;
  readonly isOwn: boolean;
  readonly onChange: (isOwn: boolean) => void;
}) {
  const t = useTranslations("deck.ownPrintingRule");
  const sentence = useRuleSentence();
  const name = useId();
  const hintId = useId();
  const radio = (value: boolean, label: ReactNode, describedBy?: string) => (
    <label
      className={cn(
        TOUCH_MIN_HEIGHT,
        "flex items-center gap-2.5 text-[var(--text-primary)]"
      )}
    >
      <input
        type="radio"
        name={name}
        checked={isOwn === value}
        onChange={() => onChange(value)}
        aria-describedby={describedBy}
        className="h-4 w-4 shrink-0 accent-[var(--accent)]"
      />
      {label}
    </label>
  );
  return (
    <fieldset className="space-y-1">
      <legend className="font-medium text-[var(--text-primary)]">
        {t("legend")}
      </legend>
      {radio(false, t("choices.account"), hintId)}
      <div className="pl-6.5">
        <p id={hintId}>
          {account ? sentence(ruleOf(account)) : t("noAccount")}
        </p>
        <Link
          href="/settings/printings"
          className={cn(
            TOUCH_MIN_HEIGHT,
            "inline-flex items-center text-[var(--accent-text)] underline underline-offset-4 hover:no-underline"
          )}
        >
          {t(account ? "changeAccount" : "chooseAccount")}
        </Link>
      </div>
      {radio(true, t("choices.deck"))}
    </fieldset>
  );
}
