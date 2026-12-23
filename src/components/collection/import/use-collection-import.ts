"use client";
/**
 * The steps of a collection import: choose a file, check its columns, look its
 * cards up, preview, save.
 *
 * Collection context, client. Each step that waits can be left: leaving aborts
 * the lookup, and an import that is already being saved goes on and reports with
 * a toast.
 *
 * @module components/collection/import/use-collection-import
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { useToast } from "@/hooks/useToast";
import { decodeImportText } from "@/lib/collection/import/decode-file";
import {
  MAX_IMPORT_FILE_BYTES,
  readImportFile,
  type ColumnMapping,
  type ImportFile,
} from "@/lib/collection/import/import-file";
import type { ImportPlan } from "@/lib/collection/import/import-plan";
import {
  prepareImport,
  type PreparedImport,
} from "@/lib/collection/import/prepare-import";
import type { PrintingAnswers } from "@/lib/collection/import/resolve-printings";
import {
  readOwnCollection,
  saveImport,
  type SavedImport,
} from "@/lib/collection/import/save-import";
import { scryfallPrintingCatalog } from "@/lib/collection/import/scryfall-printing-catalog";
import type { CollectionCard } from "@/lib/collection/types";
import { logger } from "@/lib/logger";

/** Why a chosen file cannot be imported. */
export type FileProblem =
  | "empty"
  | "too-many-rows"
  | "too-large"
  | "not-text"
  | "unreadable";

/** A readable file, with the columns as the player last set them. */
export interface ChosenFile {
  readonly name: string;
  readonly file: ImportFile;
  readonly mapping: ColumnMapping;
}

/** Why an import was not saved. */
export type ImportNotice = Exclude<SavedImport["status"], "saved">;

/** What the preview shows, besides the mode, which the preview itself holds. */
export interface PreviewState {
  readonly kind: "preview";
  readonly chosen: ChosenFile;
  readonly prepared: PreparedImport;
  /** The stored collection the preview compares with. */
  readonly owned: readonly CollectionCard[];
  readonly saving: boolean;
  readonly notice: ImportNotice | null;
}

/** The step the dialog is on. */
export type ImportStep =
  | {
      readonly kind: "choose";
      readonly reading: boolean;
      readonly problem: FileProblem | null;
    }
  | { readonly kind: "columns"; readonly chosen: ChosenFile }
  | {
      readonly kind: "lookup";
      readonly chosen: ChosenFile;
      readonly settled: number;
      readonly failed: boolean;
    }
  | PreviewState;

const START: ImportStep = { kind: "choose", reading: false, problem: null };

async function readChosenFile(chosen: File): Promise<ImportStep> {
  const refused = (problem: FileProblem): ImportStep => ({
    kind: "choose",
    reading: false,
    problem,
  });
  if (chosen.size > MAX_IMPORT_FILE_BYTES) return refused("too-large");
  try {
    const text = decodeImportText(new Uint8Array(await chosen.arrayBuffer()));
    if (text === null) return refused("not-text");
    const read = readImportFile(text);
    if (!read.ok) return refused(read.reason);
    const { file } = read;
    return {
      kind: "columns",
      chosen: { name: chosen.name, file, mapping: file.mapping },
    };
  } catch {
    return refused("unreadable");
  }
}

/** The signal of the latest task; starting one, or leaving the page, aborts the one before. */
function useLatestTask(): () => AbortSignal {
  const latest = useRef<AbortController | null>(null);
  useEffect(() => () => latest.current?.abort(), []);
  return useCallback(() => {
    latest.current?.abort();
    latest.current = new AbortController();
    return latest.current.signal;
  }, []);
}

/**
 * @param input.answers - the printings already looked up, kept by the caller so
 *   that opening the dialog again does not ask for them again
 * @param input.onSaved - closes the dialog once the import is stored
 */
export function useCollectionImport({
  answers,
  onSaved,
}: {
  readonly answers: PrintingAnswers;
  readonly onSaved: () => void;
}) {
  const [step, setStep] = useState<ImportStep>(START);
  const startTask = useLatestTask();
  const save = useSaveImport({ setStep, startTask, onSaved });

  const chooseFile = async (chosen: File) => {
    const signal = startTask();
    setStep({ kind: "choose", reading: true, problem: null });
    const next = await readChosenFile(chosen);
    if (!signal.aborted) setStep(next);
  };

  const lookUp = async (chosen: ChosenFile) => {
    const signal = startTask();
    const show = (next: ImportStep) => {
      if (!signal.aborted) setStep(next);
    };
    const looking = { kind: "lookup", chosen, failed: false } as const;
    show({ ...looking, settled: 0 });
    try {
      const owned = await readOwnCollection();
      const prepared = await prepareImport({
        ...chosen,
        owned,
        answers,
        signal,
        catalog: scryfallPrintingCatalog(),
        onProgress: (settled) => show({ ...looking, settled }),
      });
      show({
        kind: "preview",
        chosen,
        prepared,
        owned,
        saving: false,
        notice: null,
      });
    } catch (error) {
      if (signal.aborted) return;
      logger.error("Collection import lookup failed", "lookUp", error);
      show({ ...looking, settled: 0, failed: true });
    }
  };

  const showColumns = (chosen: ChosenFile) => {
    startTask();
    setStep({ kind: "columns", chosen });
  };

  return {
    step,
    chooseFile,
    showColumns,
    lookUp,
    save,
    restart: () => setStep(START),
  };
}

/** Saves the plan the preview shows, then closes the dialog or shows the preview again with the reason. */
function useSaveImport({
  setStep,
  startTask,
  onSaved,
}: {
  readonly setStep: (step: ImportStep) => void;
  readonly startTask: () => AbortSignal;
  readonly onSaved: () => void;
}) {
  const t = useTranslations("collection.import");
  const toast = useToast();
  return async (preview: PreviewState, plan: ImportPlan) => {
    const signal = startTask();
    setStep({ ...preview, saving: true, notice: null });
    const result = await saveImport(plan);
    if (result.status === "saved") {
      const { created, changed } = result;
      toast.success(t("done", { created, changed }));
      if (!signal.aborted) onSaved();
      return;
    }
    if (signal.aborted) {
      toast.error(t("notDone"));
      return;
    }
    setStep({
      ...preview,
      owned: result.owned ?? preview.owned,
      saving: false,
      notice: noticeOf(result),
    });
  };
}

/** A preview that could not be brought up to date must not say that it is. */
function noticeOf({ status, owned }: SavedImport): ImportNotice {
  if (status === "saved") return "unknown";
  return status === "collection-changed" && owned === null ? "unknown" : status;
}
