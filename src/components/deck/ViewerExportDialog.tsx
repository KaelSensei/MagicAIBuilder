"use client";
/**
 * The export dialog of a deck someone else reads (I-50 requirement 5.2): the
 * owner's dialog, over the rows the page already holds, with the files those
 * rows can feed.
 *
 * Deck interchange, UI, loaded on demand by `ViewerExportButton`. Not
 * responsible for: the deck the exporters read (`viewerExportDeck`), or what
 * is offered (`viewerExportOffer`).
 *
 * @module components/deck/ViewerExportDialog
 */
import { useMemo } from "react";
import { viewerExportOffer } from "@/lib/deck/export-offer";
import {
  viewerExportDeck,
  type ViewerExportSource,
} from "@/lib/deck/viewer-export-deck";
import { ExportModal } from "./ExportModal";

interface ViewerExportDialogProps {
  /** The deck as its page received it. */
  readonly source: ViewerExportSource;
  readonly onClose: () => void;
}

/** The dialog, open for as long as it is mounted. */
export function ViewerExportDialog({
  source,
  onClose,
}: ViewerExportDialogProps) {
  const deck = useMemo(() => viewerExportDeck(source), [source]);
  const offer = useMemo(() => viewerExportOffer(deck), [deck]);
  return <ExportModal deck={deck} offer={offer} onClose={onClose} />;
}
