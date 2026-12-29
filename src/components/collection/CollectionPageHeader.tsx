"use client";
/**
 * The top of the collection page: its title and figures, the way to
 * the wanted list, the exports, and the two ways to put cards in.
 *
 * Collection context, page UI.
 *
 * @module components/collection/CollectionPageHeader
 */
import { useTranslations } from "next-intl";
import { Check, Copy, Download, Star } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { CopyRefusedNotice } from "@/components/ui/CopyRefusedNotice";
import { useCollectionExport } from "@/hooks/useCollectionExport";
import type { CollectionCard } from "@/lib/collection/types";
import { AddToCollectionDialog } from "./AddToCollectionDialog";
import { CollectionStats } from "./CollectionStats";
import { CollectionImportButton } from "./import/CollectionImportButton";

/** Whether a dialog is open is the page's, since its empty state opens both. */
interface DialogState {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
}

interface CollectionPageHeaderProps {
  /** Every owned row: the figures and the exports cover the whole collection. */
  readonly rows: readonly CollectionCard[];
  readonly addDialog: DialogState;
  readonly importDialog: DialogState;
}

/** Title, figures, Wanted list, Copy, CSV, Import and Add Card. */
export function CollectionPageHeader({
  rows,
  addDialog,
  importDialog,
}: CollectionPageHeaderProps) {
  const t = useTranslations("collection");
  const { copied, refused, copyText, downloadCsv } = useCollectionExport(rows);
  return (
    <div className="mb-8 flex flex-wrap items-start justify-between gap-x-6 gap-y-4">
      <div>
        <h1 className="text-[28px] leading-9 font-semibold tracking-tight text-[var(--text-primary)]">
          {t("title")}
        </h1>
        <CollectionStats cards={rows} />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <ButtonLink href="/collection/wanted" variant="secondary">
          <Star className="size-3.5" aria-hidden="true" />
          {t("wanted.title")}
        </ButtonLink>
        {rows.length > 0 && (
          <>
            <Button
              variant="secondary"
              onClick={copyText}
              title={t("actions.copyText")}
            >
              {copied ? (
                <Check className="w-3.5 h-3.5 text-[var(--tone-success)]" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              {copied ? t("actions.copied") : t("actions.copy")}
            </Button>
            <Button
              variant="secondary"
              onClick={downloadCsv}
              title={t("actions.exportCsv")}
            >
              <Download className="w-3.5 h-3.5" />
              {t("actions.csv")}
            </Button>
          </>
        )}
        <CollectionImportButton {...importDialog} />
        <AddToCollectionDialog {...addDialog} />
      </div>
      {refused && (
        <CopyRefusedNotice
          instead="download"
          className="basis-full sm:text-right"
        />
      )}
    </div>
  );
}
