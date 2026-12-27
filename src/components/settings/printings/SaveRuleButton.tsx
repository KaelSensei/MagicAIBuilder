"use client";
/**
 * The button that saves a printing rule, and what the save came to (I-57 slices 4 and 10).
 *
 * @module components/settings/printings/SaveRuleButton
 */
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { ErrorLine } from "@/components/ui/ErrorLine";
import type { SaveAnswer } from "./printing-rule-requests";
import type { SaveState } from "./use-saved-choice";

interface SaveRuleButtonProps {
  readonly state: SaveState;
  /** The sentence of each outcome, which names the rule saved. */
  readonly words: Readonly<Record<SaveAnswer, string>>;
}

export function SaveRuleButton({ state, words }: SaveRuleButtonProps) {
  const t = useTranslations("settings.printings");
  return (
    <>
      <Button type="submit" size="md" disabled={state === "saving"}>
        {t(state === "saving" ? "saving" : "save")}
      </Button>
      {(state === "failed" || state === "signedOut") && (
        <ErrorLine className="text-sm">{words[state]}</ErrorLine>
      )}
      <output className="block text-sm text-[var(--text-primary)]">
        {state === "saved" && words.saved}
      </output>
    </>
  );
}
