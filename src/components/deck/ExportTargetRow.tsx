"use client";
/**
 * One export target's row in the export dialog: its buttons, the lines and
 * choices of its own, then its notices (I-50 requirements 1.2 and 2.1). The
 * Tabletop Simulator row says when the printings, and so the pictures, could
 * not be read, with Try again (AC-50-04).
 *
 * Deck interchange, UI, inside `ExportModal`, which builds each target's
 * result, reads the printings and owns the ticked choices and the copy's
 * outcome. Not responsible for building the result (`exportDeckWithOptions`).
 *
 * @module deck/ExportTargetRow
 */
import { ExportArenaCoverage } from "./ExportArenaCoverage";
import { ExportNotices } from "./ExportNotices";
import { ExportPicturesUnread } from "./ExportPicturesUnread";
import { ExportTargetButtons } from "./ExportTargetButtons";
import { ExportTargetOptions } from "./ExportTargetOptions";
import type { ExportContextState } from "@/hooks/useExportContext";
import type { ExportCopyOutcome } from "@/hooks/useExportCopy";
import type {
  ExportNotice,
  ExportOptions,
  ExportResult,
  ExportTarget,
} from "@/lib/deck/export";
import type { Deck } from "@/lib/deck/types";

/**
 * The notices a target's row shows: all of them once the printings are read;
 * before that, none about a printing, since every printing looks unknown
 * until the read answers (I-50 requirements 1.2 and 2.1). After a failed
 * read, no card is said to lack a picture: the row says the pictures could
 * not be read (`ExportPicturesUnread`).
 */
function shownNotices(
  notices: readonly ExportNotice[],
  state: ExportContextState
): readonly ExportNotice[] {
  if (state.status === "loading") {
    return notices.filter(
      ({ kind }) => kind !== "printingMissing" && kind !== "imageMissing"
    );
  }
  if (state.retry) return notices.filter(({ kind }) => kind !== "imageMissing");
  return notices;
}

interface ExportTargetRowProps {
  readonly deck: Deck;
  readonly format: ExportTarget;
  /** The target's name in the row: a brand, or the catalog's plain text. */
  readonly label: string;
  /** The target's output for the deck, with the choices ticked under it. */
  readonly result: ExportResult;
  /** Whether the printings are read yet, and what was read. */
  readonly state: ExportContextState;
  /** The choices ticked under this row. */
  readonly options: ExportOptions;
  readonly onOptionsChange: (options: ExportOptions) => void;
  /** What became of the latest copy of this target's text; null when there is nothing to say. */
  readonly copyOutcome: ExportCopyOutcome | null;
  readonly onCopy: () => void;
}

/** The row of one export target. */
export function ExportTargetRow({
  deck,
  format,
  label,
  result,
  state,
  options,
  onOptionsChange,
  copyOutcome,
  onCopy,
}: ExportTargetRowProps) {
  const ready = state.status === "ready";
  return (
    <div>
      <ExportTargetButtons
        format={format}
        label={label}
        result={result}
        ready={ready}
        copyOutcome={copyOutcome}
        onCopy={onCopy}
      />
      {format === "arena" ? (
        <ExportArenaCoverage deck={deck} state={state} format={label} />
      ) : null}
      <ExportTargetOptions
        deck={deck}
        format={format}
        label={label}
        options={options}
        onChange={onOptionsChange}
      />
      {format === "tts" && ready && state.retry ? (
        <ExportPicturesUnread format={label} onRetry={state.retry} />
      ) : null}
      <ExportNotices
        format={label}
        notices={shownNotices(result.notices, state)}
      />
    </div>
  );
}
