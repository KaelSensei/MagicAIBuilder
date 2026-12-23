"use client";

import { Check, Copy, Download } from "lucide-react";
import { useTranslations } from "next-intl";
import { CopyRefusedNotice } from "@/components/ui/CopyRefusedNotice";
import { useCopyToClipboard } from "@/hooks/useCopyToClipboard";
import { downloadTextFile } from "@/lib/download-text-file";
import {
  buildTokenLibrary,
  formatTokenLibrary,
} from "@/lib/deck/token-library";
import type { DeckCard } from "@/lib/deck/types";
import {
  GamePieceList,
  useGamePieceLines,
  type GamePieceLine,
} from "./GamePieceList";

interface TokenLibraryPanelProps {
  readonly cards: readonly DeckCard[];
}

/** The copied or downloaded checklist: the tokens, then the game pieces under their heading. */
function checklistText(
  tokenText: string,
  pieceHeading: string,
  pieceLines: readonly GamePieceLine[]
): string {
  const pieceSection =
    pieceLines.length === 0
      ? ""
      : [pieceHeading, ...pieceLines.map((line) => line.text)].join("\n");
  return [tokenText, pieceSection]
    .filter((section) => section !== "")
    .join("\n\n");
}

/**
 * Display and export the physical game pieces required by a deck: its tokens and emblems, then
 * the designations, dungeons and player counters its cards need. Renders nothing when there is
 * neither.
 */
export function TokenLibraryPanel({ cards }: TokenLibraryPanelProps) {
  const t = useTranslations("deck");
  const [copied, copy, refused] = useCopyToClipboard();
  const entries = buildTokenLibrary(cards);
  const pieceLines = useGamePieceLines(cards);
  if (entries.length === 0 && pieceLines.length === 0) return null;

  const pieceHeading = t("stats.gamePieces");
  const exportText = checklistText(
    formatTokenLibrary(entries),
    pieceHeading,
    pieceLines
  );

  return (
    <section className="rounded-lg border border-[var(--line)] bg-[var(--surface)] p-4">
      <div className="mb-2 flex items-center justify-between gap-3">
        <h3 className="text-xs text-[var(--text-secondary)]">
          {t("stats.tokenLibrary")}
        </h3>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => void copy(exportText)}
            className="rounded p-1.5 text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]"
            aria-label={
              copied
                ? t("stats.tokenLibraryCopied")
                : t("stats.copyTokenLibrary")
            }
            title={
              copied
                ? t("stats.tokenLibraryCopied")
                : t("stats.copyTokenLibrary")
            }
          >
            {copied ? (
              <Check className="h-3.5 w-3.5" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
          </button>
          <button
            type="button"
            onClick={() =>
              downloadTextFile(
                exportText,
                "deck-tokens.txt",
                "text/plain;charset=utf-8"
              )
            }
            className="rounded p-1.5 text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]"
            aria-label={t("stats.downloadTokenLibrary")}
            title={t("stats.downloadTokenLibrary")}
          >
            <Download className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
      {refused && <CopyRefusedNotice instead="download" className="mb-2" />}
      <div className="space-y-1">
        {entries.map((entry) => (
          <div
            key={`${entry.kind}:${entry.name}:${entry.power ?? ""}`}
            className="flex justify-between text-xs"
          >
            <span className="text-[var(--text-primary)]">
              {entry.name}
              {entry.power ? ` · ${entry.power}` : ""}
              <span className="text-[var(--text-secondary)]">
                {" "}
                · {t(`stats.${entry.kind}Kind`)}
              </span>
            </span>
            <span className="text-[var(--text-secondary)]">×{entry.count}</span>
          </div>
        ))}
      </div>
      <GamePieceList heading={pieceHeading} lines={pieceLines} />
    </section>
  );
}
