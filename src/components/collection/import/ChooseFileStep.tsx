"use client";
/**
 * The first step of a collection import: the file.
 *
 * Collection context, page UI. The browser reads the file; it is never uploaded.
 *
 * @module components/collection/import/ChooseFileStep
 */
import { useRef, type ChangeEvent } from "react";
import { useTranslations } from "next-intl";
import * as Dialog from "@radix-ui/react-dialog";
import { FileUp } from "lucide-react";
import { Button } from "@/components/ui/Button";
import {
  MAX_IMPORT_FILE_BYTES,
  MAX_IMPORT_ROWS,
} from "@/lib/collection/import/import-file";
import { TOUCH_TARGET } from "./StepFooter";
import type { ImportStep } from "./use-collection-import";

const PROBLEM_VALUES = {
  max: MAX_IMPORT_ROWS,
  megabytes: MAX_IMPORT_FILE_BYTES / 1_000_000,
};

/** Offers the system's file chooser, and says why a file was refused. */
export function ChooseFileStep({
  step: { reading, problem },
  onChoose,
}: {
  readonly step: Extract<ImportStep, { readonly kind: "choose" }>;
  readonly onChoose: (file: File) => Promise<void>;
}) {
  const t = useTranslations("collection.import.choose");
  const input = useRef<HTMLInputElement>(null);

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0];
    // Cleared so that choosing the same file again reads it again.
    event.currentTarget.value = "";
    if (file) void onChoose(file);
  };

  return (
    <>
      <Dialog.Description className="text-[var(--text-secondary)]">
        {t("intro")}
      </Dialog.Description>
      <input
        ref={input}
        type="file"
        hidden
        accept=".csv,.tsv,.txt,text/csv,text/plain"
        aria-label={t("inputLabel")}
        onChange={handleChange}
      />
      {problem && (
        <p role="alert" className="text-[var(--tone-danger)]">
          {t(`problem.${problem}`, PROBLEM_VALUES)}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-3 max-sm:safe-pb-4 sm:pb-6">
        <Button
          className={TOUCH_TARGET}
          disabled={reading}
          onClick={() => input.current?.click()}
        >
          <FileUp className="h-4 w-4" aria-hidden="true" />
          {reading ? t("reading") : t("button")}
        </Button>
        <span className="text-xs text-[var(--text-secondary)]">
          {t("nothingSaved")}
        </span>
      </div>
    </>
  );
}
