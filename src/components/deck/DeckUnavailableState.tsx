"use client";

import { useTranslations } from "next-intl";
import {
  PanelBarsSkeleton,
  TABLET_TITLE_BAR_CLASS,
} from "@/components/builder/PanelBarsSkeleton";
import {
  panelVisibilityClass,
  tabletPanelsClass,
} from "@/components/builder/panel-layout";
import { cn } from "@/components/ui/utils";
import { Link } from "@/i18n/navigation";
import { useBuilderPanelsPreferencesStore } from "@/lib/ui/builder-panels-preferences";

interface DeckUnavailableStateProps {
  readonly isLoading: boolean;
  readonly loadError: string | null;
  readonly errorSource?: "list" | "deck";
  readonly onRetry: () => void;
}

/**
 * The editor's shape while its deck loads. A tablet shows the two panels the
 * player keeps there (I-117 requirement 3.4).
 */
function DeckLoadingSkeleton({ label }: { readonly label: string }) {
  const beside = useBuilderPanelsPreferencesStore((state) => state.beside);
  const shown = { phonePanel: "deck", beside } as const;
  return (
    <main
      id="main-content"
      className="flex w-full flex-col self-stretch text-[var(--text-secondary)]"
    >
      <div className={cn("flex h-11 shrink-0 items-center gap-4 border-b border-[var(--line)] px-4", TABLET_TITLE_BAR_CLASS)}>
        <output aria-busy="true" className="text-sm">{label}</output>
        <div aria-hidden="true" className="h-2 w-20 rounded bg-[var(--surface)]" />
      </div>
      <div aria-hidden="true" className={cn("grid flex-1 grid-cols-1 motion-safe:animate-pulse lg:grid-cols-[15rem_minmax(0,1fr)_16rem]", tabletPanelsClass(beside))}>
        <aside className={cn("border-r border-[var(--line)] p-3", panelVisibilityClass("search", shown))}>
          <div className="mb-4 h-9 rounded bg-[var(--surface)]" />
          <div className="grid grid-cols-2 gap-2">
            {[0, 1, 2, 3].map((slot) => (
              <div key={slot} className="aspect-[3/4] rounded bg-[var(--surface)]" />
            ))}
          </div>
        </aside>
        <div className="min-w-0 p-4">
          <div className="mb-4 h-20 rounded-lg bg-[var(--surface)]" />
          <div className="mb-5 h-8 rounded bg-[var(--surface)]" />
          <div className="space-y-3">
            {[0, 1, 2, 3, 4].map((slot) => (
              <div key={slot} className="h-10 rounded bg-[var(--surface)]" />
            ))}
          </div>
        </div>
        <aside className={cn("border-l border-[var(--line)] p-3", panelVisibilityClass("stats", shown))}>
          {[0, 1, 2].map((slot) => (
            <div key={slot} className="mb-4 rounded-lg border border-[var(--line)] p-4">
              <div className="mb-3 h-4 w-2/3 rounded bg-[var(--surface)]" />
              <div className="h-20 rounded bg-[var(--surface)]" />
            </div>
          ))}
        </aside>
        <PanelBarsSkeleton />
      </div>
    </main>
  );
}

/**
 * Show a retry for a failed deck-list request, but not for a genuinely missing deck.
 *
 * It stands in for the whole deck, so each state is the page's main landmark
 * and the target of the skip link.
 */
export function DeckUnavailableState({
  isLoading,
  loadError,
  errorSource = "list",
  onRetry,
}: DeckUnavailableStateProps) {
  const t = useTranslations("builder");
  const deck = useTranslations("deck");
  const common = useTranslations("common");
  const errorTitle = errorSource === "deck" ? common("error.title") : deck("home.loadFailedTitle");
  const errorDescription = errorSource === "deck" ? common("error.description") : deck("home.loadFailedDescription");
  const retryLabel = errorSource === "deck" ? common("error.retry") : deck("home.retry");

  if (isLoading) {
    return <DeckLoadingSkeleton label={t("loading")} />;
  }

  return (
    <main id="main-content" className="text-center max-w-sm px-6">
      <p className="text-[var(--text-primary)] font-medium mb-2">
        {loadError ? errorTitle : t("deckNotFound.title")}
      </p>
      {loadError && (
        <>
          <p className="text-sm text-[var(--text-secondary)] mb-4" role="alert">
            {errorDescription}
          </p>
          <button
            type="button"
            onClick={onRetry}
            className="rounded-md bg-[var(--accent)] px-4 py-2 text-sm text-[var(--on-accent)] hover:opacity-90"
          >
            {retryLabel}
          </button>
        </>
      )}
      <Link
        href="/decks"
        className="block mt-4 text-[var(--accent-text)] hover:underline text-sm"
      >
        {t("deckNotFound.back")}
      </Link>
    </main>
  );
}
