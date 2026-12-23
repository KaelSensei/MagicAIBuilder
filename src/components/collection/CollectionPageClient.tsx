"use client";
// Collection page — lists all owned cards with stats
import { useCallback, useEffect, useMemo, useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import {
  Loader2,
  Package,
  Search,
  LayoutGrid,
  List,
  Trash2,
  Download,
  Copy,
  Check,
  AlertTriangle,
  RefreshCw,
  Image as ImageIcon,
} from "lucide-react";
import { useCollectionRowWrites } from "@/hooks/useCollectionRowWrites";
import { useCopyToClipboard } from "@/hooks/useCopyToClipboard";
import { useCollectionStore } from "@/lib/collection/store";
import { AddToCollectionDialog } from "./AddToCollectionDialog";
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
import { CardImage } from "@/components/card/CardImage";
import { PrintingSelectorModal } from "@/components/card/PrintingSelectorModal";
import type { ScryfallCard } from "@/lib/scryfall/types";
import { CollectionCardTooltip } from "@/components/collection/CollectionCardTooltip";
import { CollectionStats } from "@/components/collection/CollectionStats";
import { CollectionQuantityControl } from "@/components/collection/CollectionQuantityControl";
import { AcquisitionPlanPanel } from "@/components/collection/AcquisitionPlanPanel";
import { PrintingDeckUsage } from "@/components/collection/PrintingDeckUsage";

function CollectionLoadNotice({ onRetry }: { readonly onRetry: () => Promise<void> }) {
  const t = useTranslations("collection");
  return (
    <div role="alert" className={cn(cardSurfaceClassName, "flex flex-wrap items-center gap-3 border-amber-500/30 p-4 text-sm")}>
      <AlertTriangle className="h-5 w-5 shrink-0 text-amber-400" aria-hidden="true" />
      <span>{t("loadFailed")}</span>
      <Button type="button" variant="secondary" size="sm" onClick={() => void onRetry()}>
        <RefreshCw className="h-4 w-4" aria-hidden="true" />
        {t("retry")}
      </Button>
    </div>
  );
}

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

// --- Sub-components ---

function CollectionGridCard({
  card,
  onRemove,
  onQuantityChange,
  onOpenPrintings,
}: {
  readonly card: CollectionCard;
  readonly onRemove: (card: CollectionCard) => void;
  readonly onQuantityChange: (card: CollectionCard, qty: number) => void;
  readonly onOpenPrintings: (card: CollectionCard) => void;
}) {
  const t = useTranslations("collection");
  const handleQuantityChange = useCallback(
    (quantity: number) => onQuantityChange(card, quantity),
    [card, onQuantityChange]
  );
  return (
    <div>
    <div className="relative group/card">
      {card.imageUri ? (
        <CardImage
          imageUri={card.imageUri}
          name={card.name}
          className="w-full"
        />
      ) : (
        <div className="flex aspect-[488/680] items-center justify-center rounded-[var(--lumen-radius-lg)] border border-[var(--line)] bg-[var(--surface)]">
          <p className="text-xs text-center text-[var(--text-secondary)] px-1">
            {card.name}
          </p>
        </div>
      )}
      {/* Quantity badge */}
      <div className="absolute top-1 right-1 flex h-5 min-w-5 items-center justify-center rounded-[var(--radius-control)] bg-[var(--accent)] px-1 text-xs font-bold text-[var(--on-accent)] shadow-[var(--lumen-shadow-sm)]">
        {card.quantity}
      </div>
      {/* Foil badge */}
      {card.foil && (
        <div className="absolute top-1 left-1 rounded-[var(--radius-control)] bg-[var(--accent)] px-1.5 text-[0.6875rem] text-[var(--on-accent)] shadow-[var(--lumen-shadow-sm)]">
          {t("foilBadge")}
        </div>
      )}
      {/* Hover overlay */}
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 rounded-[var(--lumen-radius-lg)] bg-black/60 p-2 opacity-0 transition-opacity group-hover/card:opacity-100 focus-within:opacity-100">
        <p className="text-white text-xs text-center font-medium leading-tight">
          {card.name}
        </p>
        <button
          type="button"
          onClick={() => {
            onOpenPrintings(card);
          }}
          className="flex items-center gap-1 text-xs px-2 py-1 rounded bg-white/15 hover:bg-white/25 text-white"
          title={t("actions.changeArt")}
        >
          <ImageIcon className="w-3.5 h-3.5" />
          {t("actions.art")}
        </button>
        <PrintingDeckUsage
          scryfallId={card.scryfallId}
          cardName={card.name}
          compact
        />
        <CollectionQuantityControl
          cardName={card.name}
          quantity={card.quantity}
          onQuantityChange={handleQuantityChange}
        />
        <button
          type="button"
          onClick={() => onRemove(card)}
          className="text-red-400 hover:text-red-300 text-xs"
          aria-label={t("actions.removeCardFromCollection", { name: card.name })}
        >
          {t("actions.remove")}
        </button>
      </div>
    </div>
    <p className="mt-2 truncate text-xs font-medium text-[var(--text-primary)]">{card.name}</p>
    </div>
  );
}

/**
 * A list row's icon button. Shown on hover, on keyboard focus and on screens
 * without hover, where a hover-only control never appears; 24 px, 32 px on
 * touch, as the deck editor's remove buttons (WCAG 2.2 SC 2.4.7, 2.5.8), and
 * 44 px on a coarse pointer, as a primary control on a phone (I-117).
 */
const LIST_ROW_ACTION_CLASS =
  "flex h-6 w-6 shrink-0 items-center justify-center rounded opacity-0 group-hover:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100 [@media(hover:none)]:h-8 [@media(hover:none)]:w-8 [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:min-w-11 transition-opacity text-[var(--text-secondary)]";

/** The list row's "Change art" button, beside the card's name. */
const LIST_ROW_CHANGE_ART_CLASS = cn(
  LIST_ROW_ACTION_CLASS,
  "border border-transparent hover:border-[var(--line)] hover:bg-[var(--surface)] hover:text-[var(--text-primary)]"
);

/** The list row's "Remove" button, in its last column. */
const LIST_ROW_REMOVE_CLASS = cn(
  LIST_ROW_ACTION_CLASS,
  "hover:bg-red-500/20 hover:text-red-400"
);

/**
 * A list row's foil, condition or value. Below `sm` the row is a stacked card
 * whose column headings are hidden (I-117 4.1), so the figure shows its
 * heading, from `data-label`, before itself.
 */
const LIST_ROW_FIGURE_CLASS =
  "text-sm text-[var(--text-secondary)] max-sm:before:content-[attr(data-label)] max-sm:before:mr-2 max-sm:before:text-xs max-sm:before:uppercase";

function CollectionListRow({
  card,
  onRemove,
  onQuantityChange,
  onOpenPrintings,
}: {
  readonly card: CollectionCard;
  readonly onRemove: (card: CollectionCard) => void;
  readonly onQuantityChange: (card: CollectionCard, qty: number) => void;
  readonly onOpenPrintings: (card: CollectionCard) => void;
}) {
  const t = useTranslations("collection");
  const format = useFormatter();
  const handleQuantityChange = useCallback(
    (quantity: number) => onQuantityChange(card, quantity),
    [card, onQuantityChange]
  );
  const value =
    card.price === null || card.price === undefined
      ? "—"
      : format.number(card.price * card.quantity, {
          style: "currency",
          currency: "USD",
        });

  return (
    <div className="grid grid-cols-2 sm:grid-cols-[1fr_120px_80px_80px_100px_40px] gap-2 px-3 py-2 rounded hover:bg-[var(--surface-hover)] items-center group">
      <div className="col-span-2 sm:col-span-1 min-w-0 flex items-center gap-2">
        <CollectionCardTooltip card={card}>
          <span className="block text-sm text-[var(--text-primary)] truncate cursor-default">
            {card.name}
          </span>
        </CollectionCardTooltip>
        <button
          type="button"
          onClick={() => {
            onOpenPrintings(card);
          }}
          className={LIST_ROW_CHANGE_ART_CLASS}
          title={t("actions.changeArt")}
          aria-label={t("actions.changeArtFor", { name: card.name })}
        >
          <ImageIcon className="w-3.5 h-3.5" />
        </button>
        <PrintingDeckUsage scryfallId={card.scryfallId} cardName={card.name} />
      </div>
      {/* Qty controls */}
      <CollectionQuantityControl
        cardName={card.name}
        quantity={card.quantity}
        onQuantityChange={handleQuantityChange}
      />
      <span data-label={t("listHeaders.foil")} className={LIST_ROW_FIGURE_CLASS}>
        {card.foil ? (
          <span className="text-[var(--accent-text)] text-xs font-medium">
            {t("foilBadge")}
          </span>
        ) : (
          "—"
        )}
      </span>
      <span data-label={t("listHeaders.condition")} className={LIST_ROW_FIGURE_CLASS}>
        {card.condition ?? "—"}
      </span>
      <span data-label={t("listHeaders.value")} className={LIST_ROW_FIGURE_CLASS}>
        {value}
      </span>
      <button
        type="button"
        onClick={() => onRemove(card)}
        className={LIST_ROW_REMOVE_CLASS}
        aria-label={t("actions.removeCardFromCollection", { name: card.name })}
      >
        <Trash2 className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
