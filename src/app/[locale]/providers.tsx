"use client";
/**
 * The client-side composition root of every localized page: the session,
 * TanStack Query, the theme painter, the device's motion setting, the sign-in
 * bootstrap, the open deck reopened after a page load, the deck saved for
 * offline kept in step with the session, the onboarding state,
 * and the app-wide overlays (guest-deck claim offer, toasts).
 *
 * Wiring lives here, not in the providers it composes: the bootstrap payload
 * is handed to the collection store from this file, so `InitProvider` knows
 * no store (master plan P1-38).
 *
 * A context that changes here while the page is still arriving makes React
 * build the page again: a provider added around `children` waits for
 * `whenPageIsShown` before its first change (I-71 slice 7).
 *
 * @module app/[locale]/providers
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MotionConfig } from "framer-motion";
import { useCallback, useState } from "react";
import { InitProvider } from "@/components/providers/InitProvider";
import { PageSessionProvider } from "@/components/providers/PageSessionProvider";
import { ThemeSync } from "@/components/providers/ThemeSync";
import { OnboardingProvider } from "@/components/onboarding/OnboardingProvider";
import { GuestDeckClaimPrompt } from "@/components/deck/GuestDeckClaimPrompt";
import { OpenDeckAccountSync } from "@/components/deck/OpenDeckAccountSync";
import { OfflineCopyGuard } from "@/components/offline/OfflineCopyGuard";
import { MotionFeatures } from "@/components/ui/motion";
import { ToastContainer } from "@/components/ui/Toast";
import type { UserInitData } from "@/lib/auth/user-init";
import { STALE_TIME_5MIN } from "@/lib/query/stale-times";
import { useCollectionStore } from "@/lib/collection/store";

/** Entries and exits, in a chunk that arrives after the page's first load (I-71 slice 7). */
const loadMotionFeatures = () =>
  import("@/components/ui/motion-features").then(
    ({ domAnimation }) => domAnimation
  );

export function Providers({
  children,
}: {
  readonly children: React.ReactNode;
}) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: STALE_TIME_5MIN,
            retry: 2,
            refetchOnWindowFocus: false,
          },
        },
      })
  );

  const hydrateCollection = useCollectionStore(
    (state) => state.hydrateCollection
  );
  // The bootstrap payload carries the collection so that no signed-in page
  // fetches it a second time. Stable identity: InitProvider restarts the
  // request when this callback changes.
  const hydrateCollectionFromBootstrap = useCallback(
    (data: UserInitData) => hydrateCollection(data.collection),
    [hydrateCollection]
  );

  return (
    <PageSessionProvider>
      <QueryClientProvider client={queryClient}>
        <ThemeSync />
        {/* "user": framer-motion follows the device's setting. Under less
            motion it places and sizes at once, and fades keep playing. */}
        <MotionConfig reducedMotion="user">
          <MotionFeatures load={loadMotionFeatures}>
            <InitProvider onInitialized={hydrateCollectionFromBootstrap}>
              <OnboardingProvider>{children}</OnboardingProvider>
              {/* Here rather than on one page: sign-in can return to any page. */}
              <GuestDeckClaimPrompt />
              {/* Every page adds to the open deck, so every page reopens it. */}
              <OpenDeckAccountSync />
              {/* Here because a sign-in can end while any page is open. */}
              <OfflineCopyGuard />
              {/* Mounted once here: it used to live only in the builder page, so
                  toasts raised anywhere else were queued and never rendered. */}
              <ToastContainer />
            </InitProvider>
          </MotionFeatures>
        </MotionConfig>
      </QueryClientProvider>
    </PageSessionProvider>
  );
}
