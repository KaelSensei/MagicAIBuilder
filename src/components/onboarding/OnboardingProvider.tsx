"use client";
/**
 * OnboardingProvider — wraps the app and shares whether the visitor is still
 * offered the start panel of an empty deck.
 *
 * It renders nothing itself: the panel (`StartPanel`) sits in the builder, so
 * no page can be covered by it (I-39 functional requirements 1.1 and 3.1). The
 * state lives here, above every page, because the user menu's "Replay
 * tutorial" is on all of them.
 */
import { createContext, useCallback, useContext, useMemo } from "react";
import { useTranslations } from "next-intl";
import { useOnboarding } from "@/hooks/useOnboarding";
import { useToastStore } from "@/hooks/useToast";

interface OnboardingContextValue {
  /** The visitor has not dismissed the start panel, or asked for it again. */
  readonly startPanelWanted: boolean;
  /** Hides the start panel for good: on the account, or in a guest's browser. */
  readonly dismissStartPanel: () => void;
  /** Offers the start panel again, and says where it shows. */
  readonly resetOnboarding: () => Promise<void>;
}

const OnboardingContext = createContext<OnboardingContextValue>({
  startPanelWanted: false,
  dismissStartPanel: () => {},
  resetOnboarding: async () => {},
});

/** The start panel's state; outside the provider, no panel is wanted. */
export function useOnboardingContext(): OnboardingContextValue {
  return useContext(OnboardingContext);
}

interface OnboardingProviderProps {
  readonly children: React.ReactNode;
}

/** Shares one onboarding state with every page and with the header. */
export function OnboardingProvider({ children }: OnboardingProviderProps) {
  const t = useTranslations("onboarding");
  const addToast = useToastStore((s) => s.add);
  const { startPanelWanted, completeOnboarding, resetOnboarding } =
    useOnboarding();

  const dismissStartPanel = useCallback(() => {
    void completeOnboarding();
  }, [completeOnboarding]);

  // The replay is pressed from any page, and most show no empty deck, so
  // without a word nothing would seem to happen.
  const replay = useCallback(async () => {
    addToast("info", t("replayed"));
    await resetOnboarding();
  }, [addToast, resetOnboarding, t]);

  const contextValue = useMemo(
    () => ({ startPanelWanted, dismissStartPanel, resetOnboarding: replay }),
    [dismissStartPanel, replay, startPanelWanted]
  );

  return (
    <OnboardingContext.Provider value={contextValue}>
      {children}
    </OnboardingContext.Provider>
  );
}
