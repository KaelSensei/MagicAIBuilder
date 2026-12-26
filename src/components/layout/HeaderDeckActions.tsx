"use client";

/**
 * The header's deck actions, "New Deck" and "Import", shown on every page.
 *
 * Shell (`components/layout`); the only part of the header that touches the
 * deck store and the import dialog. Pages reach it through
 * `HeaderDeckActionsSlot`, which loads this module lazily. The desktop bar and
 * the mobile menu each render one instance; both read and write the UI state
 * that `Header` owns (see `header-deck-actions-state`).
 *
 * Only the desktop instance renders the import dialog, through
 * `ImportDialogSlot`, which loads its code on demand. The mobile menu
 * unmounts itself on every press, so a dialog rendered inside it disappeared
 * with the menu the moment "Import" opened it; the desktop bar is always
 * mounted, only hidden by CSS on small screens, and the dialog is a portal, so
 * it shows from there on every viewport.
 *
 * Both buttons stay disabled until this module has hydrated. The server HTML
 * holds them, but their click handlers arrive only with this lazy chunk, so a
 * press before then did nothing at all: no request, no spinner, no message
 * (I-01). A disabled button tells the player, and Playwright's `click()`, to
 * wait.
 *
 * @module layout/HeaderDeckActions
 */

import {
  useCallback,
  useContext,
  useRef,
  type Dispatch,
  type SetStateAction,
} from "react";
import { SessionContext } from "next-auth/react";
import { useTranslations } from "next-intl";
import { Loader2, Plus, Upload } from "lucide-react";
import { useRouter } from "@/i18n/navigation";
import { ImportDialogSlot } from "@/components/deck/ImportDialogSlot";
import type { HeaderDeckActionsUiState } from "@/components/layout/header-deck-actions-state";
import {
  useNewImportDeck,
  useOpenImport,
} from "@/components/layout/use-import-into-new-deck";
import { Button } from "@/components/ui/Button";
import { useDeckCreateFailureReport } from "@/hooks/useDeckFailureReport";
import { useHasHydrated } from "@/hooks/useHasHydrated";
import { useDeckStore } from "@/lib/deck/store";

/** Where the actions sit. The layouts differ only in button spacing. */
export type HeaderDeckActionsLayout = "desktop" | "mobile";

export interface HeaderDeckActionsProps {
  /** The deck open in the builder. Import then fills it instead of a new deck. */
  readonly deckId?: string;
  readonly layout: HeaderDeckActionsLayout;
  /** Shared with the other instance through `Header`. */
  readonly uiState: HeaderDeckActionsUiState;
  readonly onUiStateChange: Dispatch<SetStateAction<HeaderDeckActionsUiState>>;
  /** Runs on every press, before the action. The mobile menu closes with it. */
  readonly onAction?: () => void;
}

type UiStateChange = HeaderDeckActionsProps["onUiStateChange"];

interface LayoutConfig {
  /** Renders the one import dialog; the other instance only asks to open it. */
  readonly hostsImportDialog: boolean;
  readonly importClassName: string | undefined;
  readonly newDeckClassName: string | undefined;
}

// The desktop bar hosts the dialog because it never unmounts (see the module
// header). In the mobile menu the buttons stack in a column and keep their own
// width.
const LAYOUTS: Record<HeaderDeckActionsLayout, LayoutConfig> = {
  desktop: {
    hostsImportDialog: true,
    importClassName: undefined,
    newDeckClassName: undefined,
  },
  mobile: {
    hostsImportDialog: false,
    importClassName: "w-fit",
    newDeckClassName: "mt-2 w-fit",
  },
};

/**
 * Creates a deck named in the player's locale and opens it in the builder.
 *
 * Refuses a second press while one creation is pending. On failure the
 * player gets a toast and the button is enabled again.
 */
function useNewDeck(pending: boolean, onUiStateChange: UiStateChange) {
  const t = useTranslations("common");
  const router = useRouter();
  const createDeck = useDeckStore((s) => s.createDeck);
  const reportFailure = useDeckCreateFailureReport();

  return useCallback(async () => {
    if (pending) return;
    onUiStateChange((s) => ({ ...s, isCreatingDeck: true }));
    try {
      // The default name is stored data: write it once, in the creator's
      // locale, as the imported-deck name does.
      const id = await createDeck(t("nav.newDeck"));
      router.push(`/builder/${id}`);
    } catch (error) {
      reportFailure("HeaderDeckActions.newDeck", error);
    } finally {
      onUiStateChange((s) => ({ ...s, isCreatingDeck: false }));
    }
  }, [createDeck, onUiStateChange, pending, reportFailure, router, t]);
}

/**
 * "Import" and "New Deck" for the header. Both stay quiet: the bar is on every
 * page, and the page below it owns the one primary button.
 *
 * In the builder, "Import" opens the dialog on the current deck. Elsewhere the
 * list goes to a deck created once the player confirms the import (see
 * `useNewImportDeck`). "New Deck" creates and opens
 * a deck (see `useNewDeck`). `onAction` runs first on every press, so the
 * mobile menu is gone before the action starts; the dialog survives that
 * because the desktop instance hosts it, and its open state is the shared
 * `uiState.importOpen` on every page.
 */
export function HeaderDeckActions({
  deckId,
  layout,
  uiState,
  onUiStateChange,
  onAction,
}: HeaderDeckActionsProps) {
  const t = useTranslations("common");
  const { importOpen, isCreatingDeck, importFormat } = uiState;
  // Before the hydration the buttons have no handler yet (see the module header).
  const waitingForCode = !useHasHydrated();
  const layoutConfig = LAYOUTS[layout];
  const newDeck = useNewDeck(isCreatingDeck, onUiStateChange);
  // Read without `useSession`, which throws where no provider is mounted.
  const signedOut = useContext(SessionContext)?.status === "unauthenticated";
  const importFromHome = useOpenImport(onUiStateChange, { signedOut });
  const { newDeck: newImportDeck, forget: forgetImportDeck } =
    useNewImportDeck(importFormat);

  const handleImportOpenChange = useCallback(
    (open: boolean) => {
      if (!open) forgetImportDeck();
      onUiStateChange((s) => ({ ...s, importOpen: open }));
    },
    [forgetImportDeck, onUiStateChange]
  );
  const openImport = useCallback(
    () => handleImportOpenChange(true),
    [handleImportOpenChange]
  );

  const importButtonRef = useRef<HTMLButtonElement>(null);
  const importButtonElement = useCallback(() => importButtonRef.current, []);

  const press = (action: () => void | Promise<void>) => () => {
    onAction?.();
    void action();
  };

  return (
    <>
      <Button
        ref={importButtonRef}
        variant="ghost"
        aria-haspopup="dialog"
        aria-expanded={importOpen}
        onClick={press(deckId ? openImport : importFromHome)}
        disabled={waitingForCode}
        className={layoutConfig.importClassName}
      >
        <Upload className="h-3.5 w-3.5" />
        {t("nav.import")}
      </Button>
      {layoutConfig.hostsImportDialog && (
        <ImportDialogSlot
          open={importOpen}
          onOpenChange={handleImportOpenChange}
          newDeck={deckId ? undefined : newImportDeck}
          returnFocusFallback={importButtonElement}
        />
      )}
      <Button
        variant="secondary"
        onClick={press(newDeck)}
        disabled={waitingForCode || isCreatingDeck}
        className={layoutConfig.newDeckClassName}
      >
        {isCreatingDeck ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : (
          <Plus className="h-3.5 w-3.5" />
        )}
        {t("nav.newDeck")}
      </Button>
    </>
  );
}
