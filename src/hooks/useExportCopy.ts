"use client";
/**
 * The export dialog's Copy buttons: hands a target's text to the phone's share
 * sheet or to the clipboard, and says what became of the latest press.
 *
 * Deck interchange (client), for `ExportModal`. Not responsible for building
 * the text, nor for the share sheet's rules (`lib/share-or-copy`).
 *
 * @module hooks/useExportCopy
 */
import { useState } from "react";
import type { ExportTarget } from "@/lib/deck/export";
import { shareOrCopy, type ShareOrCopyOutcome } from "@/lib/share-or-copy";

/** How long a target says "Copied!". */
const COPIED_MS = 2000;

/** What a target's row says after a press: its text was copied, or the browser refused. */
export type ExportCopyOutcome = "copied" | "refused";

interface ExportCopyAnswer {
  readonly format: ExportTarget;
  readonly outcome: ExportCopyOutcome;
}

/** The copy action, and its latest answer for each target. */
export interface ExportCopy {
  /** What the target's row says; null when it has nothing to say. */
  readonly outcomeOf: (format: ExportTarget) => ExportCopyOutcome | null;
  /** Shares or copies a target's text. Never rejects. */
  readonly copyTarget: (format: ExportTarget, text: string) => Promise<void>;
}

/** Shares or copies the text; a refused clipboard is an answer, not a rejection. */
async function copyOrRefuse(
  text: string,
  title: string
): Promise<ShareOrCopyOutcome | "refused"> {
  try {
    return await shareOrCopy({ text, title });
  } catch {
    return "refused";
  }
}

/**
 * On a phone, copy opens the share sheet (I-50 requirement 5.4): only a copy
 * to the clipboard says "copied", for two seconds. A refusal stays until the
 * next press, on any target.
 *
 * @param title - the title the share sheet shows with the text
 */
export function useExportCopy(title: string): ExportCopy {
  const [answer, setAnswer] = useState<ExportCopyAnswer | null>(null);

  const copyTarget = async (
    format: ExportTarget,
    text: string
  ): Promise<void> => {
    const outcome = await copyOrRefuse(text, title);
    if (outcome === "shared" || outcome === "dismissed") {
      setAnswer(null);
      return;
    }
    const latest: ExportCopyAnswer = { format, outcome };
    setAnswer(latest);
    if (outcome === "refused") return;
    // A later press may have answered since: its own words stay.
    setTimeout(
      () => setAnswer((current) => (current === latest ? null : current)),
      COPIED_MS
    );
  };

  return {
    outcomeOf: (format) => (answer?.format === format ? answer.outcome : null),
    copyTarget,
  };
}
