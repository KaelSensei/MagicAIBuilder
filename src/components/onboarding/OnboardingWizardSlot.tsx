"use client";
/**
 * Lazy entry to the onboarding dialog (I-71 slice 7).
 *
 * Identity (`components/onboarding`). The header of every page imports the
 * onboarding provider for the user menu's "Replay tutorial", so a static
 * import of the dialog put it, and Radix's dialog with it, in the first load
 * of every page (`perf-budgets.json`), for a dialog an account sees once.
 * `OnboardingProvider` renders this slot instead, only while the dialog is
 * wanted, and the dialog's code is loaded then, in a chunk of its own.
 *
 * @module onboarding/OnboardingWizardSlot
 */
import { useEffect } from "react";
import { useTranslations } from "next-intl";
import { useOnDemandPart } from "@/hooks/useOnDemandPart";
import { useToastStore } from "@/hooks/useToast";
import { onDemandPart, type OnDemandPart } from "@/lib/async/on-demand-part";
import type {
  OnboardingWizard,
  OnboardingWizardProps,
} from "./OnboardingWizard";

/** The code of the onboarding dialog, and where its load stands. */
export type OnboardingWizardCode = OnDemandPart<typeof OnboardingWizard>;

/** The onboarding dialog's code, in a chunk of its own. */
export const onboardingWizardCode: OnboardingWizardCode = onDemandPart(
  "OnboardingWizard",
  () => import("./OnboardingWizard").then((module) => module.OnboardingWizard)
);

/** What the provider passes to the dialog. */
interface OnboardingWizardSlotProps extends OnboardingWizardProps {
  /** The dialog's code: {@link onboardingWizardCode}, unless a test passes code it controls. */
  readonly code: OnboardingWizardCode;
  /** The player asked for the dialog (a replay), so they are told when it cannot open. */
  readonly asked: boolean;
  /**
   * The dialog's code could not load: the caller takes its request back, so
   * that the next one mounts the slot again, which loads the code again.
   */
  readonly onUnavailable: () => void;
}

/**
 * `OnboardingWizard`, loaded on demand, with the same props. Until its code
 * arrives the slot renders nothing, so the page stays usable. When the code
 * fails to load, a toast says so to a player who asked for the dialog; a
 * first-time visitor, who did not, is told nothing.
 */
export function OnboardingWizardSlot({
  code,
  asked,
  onUnavailable,
  ...props
}: OnboardingWizardSlotProps) {
  const t = useTranslations("common.onDemand");
  const addToast = useToastStore((s) => s.add);
  const wizard = useOnDemandPart(code, true);
  useEffect(() => {
    let mounted = true;
    // The load `useOnDemandPart` has just started: a part loads once at a time.
    void code.load().then(() => {
      if (!mounted || code.state().status !== "failed") return;
      if (asked) addToast("error", t("failed"));
      onUnavailable();
    });
    return () => {
      mounted = false;
    };
  }, [addToast, asked, code, onUnavailable, t]);
  if (wizard.status !== "ready") return null;
  const Wizard = wizard.value;
  return <Wizard {...props} />;
}
