"use client";
/**
 * The changes a player makes to their two-step sign-in in Settings → Security,
 * and what the section shows meanwhile: the app to add, then the recovery codes.
 *
 * @module components/settings/security/two-step/useTwoStep
 */
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { useProofRequest } from "@/components/settings/reauth/useProofRequest";
import { useSecurityChange } from "@/components/settings/security/useSecurityChange";
import type { AppToAdd } from "@/lib/auth/account-security/security-contract";
import {
  confirmTwoStep,
  renewCodes,
  startTwoStep,
  type FirstCodeForm,
  type TwoStepRefusal,
} from "./two-step-request";

/** What the section shows under its text. */
export type TwoStepPanel =
  | { readonly kind: "none" }
  | { readonly kind: "setup"; readonly app: AppToAdd }
  | {
      readonly kind: "codes";
      readonly codes: readonly string[];
      /** They replace others, which no longer work. */
      readonly areRenewed: boolean;
    };

const NOTHING: TwoStepPanel = { kind: "none" };
const saysNothing = () => "";

/**
 * @param isOn - whether two-step sign-in is on now
 * @param onChanged - something changed: read the account again
 */
export function useTwoStep(isOn: boolean, onChanged: () => void) {
  const t = useTranslations("settings.security.twoStep");
  const headingRef = useRef<HTMLHeadingElement>(null);
  const { ask, dialog } = useProofRequest();
  const { busy, news, run } = useSecurityChange<TwoStepRefusal>({
    ask,
    onChanged,
  });
  const [panel, setPanel] = useState<TwoStepPanel>(NOTHING);

  // The button that was pressed goes with its panel; a new panel takes the focus itself.
  const isPanelClosing = useRef(false);
  useEffect(() => {
    if (panel.kind === "none" && isPanelClosing.current) {
      headingRef.current?.focus();
    }
    isPanelClosing.current = panel.kind !== "none";
  }, [panel.kind]);

  // Turned off: its button goes once the account is read again.
  const wasOn = useRef(isOn);
  useEffect(() => {
    if (wasOn.current && !isOn) headingRef.current?.focus();
    wasOn.current = isOn;
  }, [isOn]);

  return {
    busy,
    news,
    panel,
    /** The question that asks for a proof, or null. */
    dialog,
    ask,
    headingRef,
    close: () => setPanel(NOTHING),
    /** Asks for the key of an app. Nothing is on until its first code. */
    start: () =>
      run({
        send: async () => {
          const outcome = await startTwoStep();
          if (outcome.kind === "done") {
            setPanel({ kind: "setup", app: outcome.done });
          }
          return outcome;
        },
        describe: saysNothing,
      }),
    confirm: (form: FirstCodeForm) =>
      run({
        send: async () => {
          const outcome = await confirmTwoStep(form);
          if (outcome.kind === "done") {
            const codes = outcome.done.recoveryCodes;
            setPanel({ kind: "codes", codes, areRenewed: false });
          }
          return outcome;
        },
        describe: ({ ended }) =>
          form.endOtherSessions
            ? t("turnedOnAndEnded", { count: ended })
            : t("turnedOn"),
      }),
    renew: () =>
      run({
        send: async () => {
          const outcome = await renewCodes();
          if (outcome.kind === "done") {
            setPanel({ kind: "codes", codes: outcome.done, areRenewed: true });
          }
          return outcome;
        },
        describe: saysNothing,
      }),
    /** Tells that it was turned off, once the dialog is done. */
    turnedOff: (endedOthers: boolean, count: number) =>
      run({
        send: async () => ({ kind: "done", done: count }),
        describe: () =>
          endedOthers ? t("turnedOffAndEnded", { count }) : t("turnedOff"),
      }),
  };
}
