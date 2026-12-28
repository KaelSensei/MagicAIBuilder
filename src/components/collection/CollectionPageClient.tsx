"use client";
/**
 * The collection page: what the player owns, what it is worth, and the cards
 * themselves, ordered and filtered as the player asks.
 *
 * Collection context, page UI. The collection store holds the rows; this
 * component reads them once, on arrival, and lays the page's parts out.
 *
 * @module components/collection/CollectionPageClient
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";
import { PrintingSelectorModalSlot } from "@/components/card/PrintingSelectorModalSlot";
import { WhatsThisPanel } from "@/components/help/WhatsThisPanel";
import { useCollectionRowWrites } from "@/hooks/useCollectionRowWrites";
import { useCollectionView } from "@/hooks/useCollectionView";
import { useHasHydrated } from "@/hooks/useHasHydrated";
import { useDismissedPanels } from "@/hooks/useHelpPanels";
import { usePrintingSwap } from "@/hooks/usePrintingSwap";
import { useCollectionStore } from "@/lib/collection/store";
import type { CollectionCard } from "@/lib/collection/types";
import { AcquisitionPlanPanel } from "./AcquisitionPlanPanel";
import { CollectionCards } from "./CollectionCards";
import {
  CollectionLoadNotice,
  CollectionSessionNotice,
} from "./CollectionLoadNotice";
import { CollectionPageHeader } from "./CollectionPageHeader";
import { CollectionViewControls } from "./CollectionViewControls";
import { EmptyCollection } from "./EmptyCollection";

/** Every owned row, plain and foil; the same list until one of them changes. */
function useOwnedRows(): readonly CollectionCard[] {
  const plain = useCollectionStore((state) => state.collectionCards);
  const foil = useCollectionStore((state) => state.collectionCardsFoil);
  return useMemo(
    () => [...Object.values(plain), ...Object.values(foil)],
    [plain, foil]
  );
}

/** What went wrong with the page's last request, if anything did. */
function useFailureNotice() {
  const loadError = useCollectionStore((state) => state.loadError);
  const sessionEnded = useCollectionStore((state) => state.sessionEnded);
  const loadCollection = useCollectionStore((state) => state.loadCollection);
  if (sessionEnded) return <CollectionSessionNotice />;
  if (loadError) return <CollectionLoadNotice onRetry={loadCollection} />;
  return null;
}

function CollectionLoading() {
  const t = useTranslations("collection");
  return (
    <div className="flex items-center justify-center flex-1 text-[var(--text-secondary)]">
      <Loader2 className="w-5 h-5 animate-spin mr-2" />
      {t("loading")}
    </div>
  );
}

/** The collection page's content, under the app's header. */
export function CollectionPageClient() {
  const hasHydrated = useHasHydrated();
  const rows = useOwnedRows();
  const isLoading = useCollectionStore((state) => state.isLoading);
  const loadError = useCollectionStore((state) => state.loadError);
  const loadCollection = useCollectionStore((state) => state.loadCollection);
  const failureNotice = useFailureNotice();
  const writes = useCollectionRowWrites();
  const printingSwap = usePrintingSwap(writes);
  const choices = useCollectionView();
  // Held here so the empty state's buttons open the header's dialogs.
  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  /** How many times the import closed: it may have changed any row, so the cards are arranged anew. */
  const [importsClosed, setImportsClosed] = useState(0);
  // Asked with the cards, so that the panel finds the answer when they show.
  useDismissedPanels();
  const changeImportOpen = useCallback((open: boolean) => {
    setImportOpen(open);
    if (!open) setImportsClosed((count) => count + 1);
  }, []);

  useEffect(() => {
    void loadCollection();
  }, [loadCollection]);

  // The server has not read the collection: without this its page would say
  // "empty", with buttons that lose every press made before the hydration.
  if (!hasHydrated || isLoading) return <CollectionLoading />;

  if (loadError && rows.length === 0) {
    return (
      <main
        id="main-content"
        className="flex flex-1 items-center justify-center p-6"
      >
        {failureNotice}
      </main>
    );
  }

  return (
    <main
      id="main-content"
      className="flex-1 overflow-y-auto px-4 pt-10 pb-20 sm:px-8"
    >
      {failureNotice && (
        <div className="mx-auto mb-6 max-w-7xl">{failureNotice}</div>
      )}
      <PrintingSelectorModalSlot
        card={printingSwap.card}
        isForDeck={false}
        onSelect={printingSwap.select}
        onClose={printingSwap.close}
      />
      <div className="mx-auto max-w-7xl">
        <CollectionPageHeader
          rows={rows}
          addDialog={{ open: addDialogOpen, onOpenChange: setAddDialogOpen }}
          importDialog={{ open: importOpen, onOpenChange: changeImportOpen }}
        />
        <WhatsThisPanel panel="collection" />
        <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
          <div>
            <CollectionViewControls rows={rows} choices={choices} />
            {rows.length === 0 ? (
              <EmptyCollection
                onAddCards={() => setAddDialogOpen(true)}
                onImportFile={() => setImportOpen(true)}
              />
            ) : (
              <CollectionCards
                key={importsClosed}
                rows={rows}
                choices={choices}
                onRemove={writes.removeRow}
                onQuantityChange={writes.changeQuantity}
                onOpenPrintings={printingSwap.open}
              />
            )}
          </div>
          <AcquisitionPlanPanel />
        </div>
      </div>
    </main>
  );
}
