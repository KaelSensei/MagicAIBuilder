"use client";
/**
 * The second step of a collection import: which app wrote the file, and which
 * column is read as what. The player can change any of them before going on.
 *
 * Collection context, page UI.
 *
 * @module components/collection/import/ColumnsStep
 */
import { useId } from "react";
import { useTranslations } from "next-intl";
import * as Dialog from "@radix-ui/react-dialog";
import { Button } from "@/components/ui/Button";
import { fieldShellClassName } from "@/components/ui/Input";
import { cn } from "@/components/ui/utils";
import {
  IMPORT_FIELDS,
  mappingProblem,
  type ImportField,
} from "@/lib/collection/import/import-file";
import { StepFooter, TOUCH_TARGET } from "./StepFooter";
import type { ChosenFile } from "./use-collection-import";

const NOT_READ = "";

/** Shows how the file is read, one select per field, and refuses to go on without a count or a printing. */
export function ColumnsStep({
  chosen,
  onChange,
  onBack,
  onNext,
}: {
  readonly chosen: ChosenFile;
  readonly onChange: (chosen: ChosenFile) => void;
  readonly onBack: () => void;
  readonly onNext: (chosen: ChosenFile) => Promise<void>;
}) {
  const t = useTranslations("collection.import");
  const { name, file, mapping } = chosen;
  const problem = mappingProblem(mapping);
  // Only ManaBox tells the cards of a list, which may not be owned, by a column.
  const fields = IMPORT_FIELDS.filter(
    (field) => field !== "binderType" || file.source === "manabox"
  );
  return (
    <>
      <Dialog.Description className="break-words text-[var(--text-secondary)]">
        {t("file", { name, rows: file.records.length })}
      </Dialog.Description>
      <div className="space-y-1">
        <p className="font-medium">{t(`columns.source.${file.source}`)}</p>
        <p className="text-[var(--text-secondary)]">{t("columns.check")}</p>
        {file.source === "deckbox" && mapping.scryfallId === null && (
          <p className="text-[var(--tone-warning)]">{t("columns.deckbox")}</p>
        )}
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {fields.map((field) => (
          <ColumnSelect
            key={field}
            field={field}
            chosen={chosen}
            onChange={(column) =>
              onChange({ ...chosen, mapping: { ...mapping, [field]: column } })
            }
          />
        ))}
      </div>
      {mapping.finish === null && (
        <p className="text-[var(--text-secondary)]">{t("columns.noFinish")}</p>
      )}
      {problem && (
        <p role="alert" className="text-[var(--tone-danger)]">
          {t(`columns.problem.${problem}`)}
        </p>
      )}
      <StepFooter>
        <Button variant="secondary" className={TOUCH_TARGET} onClick={onBack}>
          {t("columns.back")}
        </Button>
        <Button
          className={TOUCH_TARGET}
          disabled={problem !== null}
          onClick={() => void onNext(chosen)}
        >
          {t("columns.next")}
        </Button>
      </StepFooter>
    </>
  );
}

function ColumnSelect({
  field,
  chosen: { file, mapping },
  onChange,
}: {
  readonly field: ImportField;
  readonly chosen: ChosenFile;
  readonly onChange: (column: number | null) => void;
}) {
  const t = useTranslations("collection.import.columns");
  const id = useId();
  const column = mapping[field];
  const example = column === null ? null : file.records[0]?.fields[column];
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="text-xs text-[var(--text-secondary)]">
        {t(`field.${field}`)}
      </label>
      <select
        id={id}
        aria-describedby={`${id}-example`}
        value={column ?? NOT_READ}
        onChange={({ target }) =>
          onChange(target.value === NOT_READ ? null : Number(target.value))
        }
        className={cn(fieldShellClassName, TOUCH_TARGET, "mt-1 w-full px-3 py-2")}
      >
        <option value={NOT_READ}>{t("notRead")}</option>
        {file.header.map((heading, index) => (
          // Two columns can share a heading; their place tells them apart.
          <option key={`${index}:${heading}`} value={index}>
            {heading || `#${index + 1}`}
          </option>
        ))}
      </select>
      <p
        id={`${id}-example`}
        className="mt-1 min-h-4 truncate text-xs text-[var(--text-secondary)]"
      >
        {column !== null &&
          (example ? t("example", { value: example }) : t("emptyExample"))}
      </p>
    </div>
  );
}
