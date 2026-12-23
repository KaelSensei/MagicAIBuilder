"use client";
// Collection page — lists all owned cards with stats
import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import {
  Loader2,
  Package,
  Search,
  LayoutGrid,
  List,
  Download,
  Copy,
  Check,
} from "lucide-react";
import { useCollectionRowWrites } from "@/hooks/useCollectionRowWrites";
import { useCopyToClipboard } from "@/hooks/useCopyToClipboard";
import { useCollectionStore } from "@/lib/collection/store";
import { AddToCollectionDialog } from "./AddToCollectionDialog";
import { CollectionGridCard } from "./CollectionGridCard";
import { CollectionListRow } from "./CollectionListRow";
import { CollectionLoadNotice } from "./CollectionLoadNotice";
import { EmptyCollection } from "./EmptyCollection";
import { CollectionImportButton } from "./import/CollectionImportButton";
import { formatCollectionText } from "@/lib/collection/shopping-list";
import { formatCollectionPrintingCsv } from "@/lib/collection/printing-csv";
import { downloadTextFile } from "@/lib/download-text-file";
import { Button } from "@/components/ui/Button";
import { cardSurfaceClassName } from "@/components/ui/Card";
import { CopyRefusedNotice } from "@/components/ui/CopyRefusedNotice";
import { Input } from "@/components/ui/Input";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { cn } from "@/components/ui/utils";
import type { CollectionCard } from "@/lib/collection/types";
import { PrintingSelectorModal } from "@/components/card/PrintingSelectorModal";
import type { ScryfallCard } from "@/lib/scryfall/types";
import { CollectionStats } from "@/components/collection/CollectionStats";
import { AcquisitionPlanPanel } from "@/components/collection/AcquisitionPlanPanel";

export function CollectionPageClient() {
  const t = useTranslations("collection");
  const {
    collectionCards,
    collectionCardsFoil,
    isLoading,
    loadError,
    loadCollection,
  } = useCollectionStore();
  const { removeRow, changeQuantity, changePrinting, reportPrintingsLoadFailure } =
    useCollectionRowWrites();
  const [viewMode, setViewMode] = useState<"grid" | "list">("list");
  const [searchQuery, setSearchQuery] = useState("");
  // Held here so the empty state's "Add cards" opens the toolbar's dialog.
  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);

  useEffect(() => {
    void loadCollection();
  }, [loadCollection]);

  const allCards = [
    ...Object.values(collectionCards),
    ...Object.values(collectionCardsFoil),
  ].sort((a, b) => a.name.localeCompare(b.name));

  const filtered = allCards.filter((c) =>
    c.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const [copied, copy, refused] = useCopyToClipboard();
  const [printingsTarget, setPrintingsTarget] = useState<CollectionCard | null>(
    null
  );
  const [printingsCard, setPrintingsCard] = useState<ScryfallCard | null>(null);

  const exportCards = useMemo(
    () =>
      allCards.map((c) => ({
        scryfallId: c.scryfallId,
        name: c.name,
        quantity: c.quantity,
        foil: c.foil,
        condition: c.condition,
        price: c.price,
      })),
    [allCards]
  );

  const handleCopyText = () => void copy(formatCollectionText(exportCards));

  const handleExportCsv = useCallback(() => {
    const csv = formatCollectionPrintingCsv(exportCards);
    downloadTextFile(csv, "my-collection.csv", "text/csv;charset=utf-8;");
  }, [exportCards]);

  const openPrintingsModal = useCallback(async (card: CollectionCard) => {
    try {
      const { getCardById } = await import("@/lib/scryfall/client");
      const scryfallCard = await getCardById(card.scryfallId);
      setPrintingsTarget(card);
      setPrintingsCard(scryfallCard);
    } catch {
      reportPrintingsLoadFailure(card);
    }
  }, [reportPrintingsLoadFailure]);

  const handleSelectPrinting = useCallback(
    async (printing: ScryfallCard) => {
      if (!printingsTarget) return;
      // Closed first, so a slow save never closes a selector opened meanwhile.
      setPrintingsCard(null);
      setPrintingsTarget(null);
      await changePrinting(printingsTarget, printing);
    },
    [printingsTarget, changePrinting]
  );

  if (isLoading) {
    return (
      <div className="flex items-center justify-center flex-1 text-[var(--text-secondary)]">
        <Loader2 className="w-5 h-5 animate-spin mr-2" />
        {t("loading")}
      </div>
    );
  }

  if (loadError && allCards.length === 0) {
    return (
      <main
        id="main-content"
        className="flex flex-1 items-center justify-center p-6"
      >
        <CollectionLoadNotice onRetry={loadCollection} />
      </main>
    );
  }

  return (
    <main
      id="main-content"
      className="flex-1 overflow-y-auto px-4 pt-10 pb-20 sm:px-8"
    >
      {loadError && (
        <div className="mx-auto mb-6 max-w-7xl">
          <CollectionLoadNotice onRetry={loadCollection} />
        </div>
      )}
      {/* Printings modal */}
      {printingsCard && (
        <PrintingSelectorModal
          card={printingsCard}
          onSelect={handleSelectPrinting}
          onClose={() => {
            setPrintingsCard(null);
            setPrintingsTarget(null);
          }}
        />
      )}
      {/* Header */}
      <div className="mx-auto max-w-7xl">
        <div className="mb-8 flex flex-wrap items-start justify-between gap-x-6 gap-y-4">
          <div>
            <h1 className="text-[28px] leading-9 font-semibold tracking-tight text-[var(--text-primary)]">
              {t("title")}
            </h1>
            <CollectionStats cards={allCards} />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {allCards.length > 0 && (
              <>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={handleCopyText}
                  title={t("actions.copyText")}
                >
                  {copied ? (
                    <Check className="w-3.5 h-3.5 text-green-400" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  {copied ? t("actions.copied") : t("actions.copy")}
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={handleExportCsv}
                  title={t("actions.exportCsv")}
                >
                  <Download className="w-3.5 h-3.5" />
                  {t("actions.csv")}
                </Button>
              </>
            )}
            <CollectionImportButton
              open={importOpen}
              onOpenChange={setImportOpen}
            />
            <AddToCollectionDialog
              open={addDialogOpen}
              onOpenChange={setAddDialogOpen}
            />
          </div>
          {refused && (
            <CopyRefusedNotice
              instead="download"
              className="basis-full sm:text-right"
            />
          )}
        </div>

        <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div>
        {/* Search + view toggle */}
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <div className="relative min-w-0 max-w-md flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--text-secondary)]" />
            <Input
              type="text"
              placeholder={t("searchPlaceholder")}
              aria-label={t("searchPlaceholder")}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10"
            />
          </div>
          <SegmentedControl
            aria-label={t("viewMode.layout")}
            options={[
              {
                value: "grid",
                label: t("viewMode.gridView"),
                icon: <LayoutGrid className="w-4 h-4" />,
                hideLabel: true,
              },
              {
                value: "list",
                label: t("viewMode.listView"),
                icon: <List className="w-4 h-4" />,
                hideLabel: true,
              },
            ]}
            value={viewMode}
            onChange={setViewMode}
            size="md"
            className="ml-auto border border-[var(--line)]"
          />
        </div>

        {/* Cards */}
        {allCards.length === 0 && (
          <EmptyCollection
            onAddCards={() => setAddDialogOpen(true)}
            onImportFile={() => setImportOpen(true)}
          />
        )}
        {allCards.length > 0 && filtered.length === 0 && (
          <div className="flex flex-col items-center justify-center py-20 text-[var(--text-secondary)] gap-3">
            <Package className="w-10 h-10" aria-hidden="true" />
            <p className="text-sm">{t("empty.noMatch")}</p>
          </div>
        )}
        {filtered.length > 0 && viewMode === "grid" && (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-8 gap-3">
            {filtered.map((card) => (
              <CollectionGridCard
                key={card.id}
                card={card}
                onRemove={removeRow}
                onQuantityChange={changeQuantity}
                onOpenPrintings={openPrintingsModal}
              />
            ))}
          </div>
        )}
        {filtered.length > 0 && viewMode !== "grid" && (
          <div className={cn(cardSurfaceClassName, "overflow-x-auto")}>
            <div className="space-y-1 sm:min-w-[40rem]">
              <div className="hidden grid-cols-[1fr_120px_80px_80px_100px_40px] gap-2 sm:grid border-b border-[var(--line)] px-3 py-2 text-xs text-[var(--text-secondary)]">
                <span>{t("listHeaders.card")}</span>
                <span>{t("listHeaders.qty")}</span>
                <span>{t("listHeaders.foil")}</span>
                <span>{t("listHeaders.condition")}</span>
                <span>{t("listHeaders.value")}</span>
                <span />
              </div>
              {filtered.map((card) => (
                <CollectionListRow
                  key={card.id}
                  card={card}
                  onRemove={removeRow}
                  onQuantityChange={changeQuantity}
                  onOpenPrintings={openPrintingsModal}
                />
              ))}
            </div>
          </div>
        )}
        </div>
        <AcquisitionPlanPanel />
        </div>
      </div>
    </main>
  );
}
