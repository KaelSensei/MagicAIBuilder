"use client";
/**
 * What an import does not keep as the file writes it: conditions read on another
 * scale, etched copies, and the columns a collection has no place for.
 *
 * Collection context, page UI.
 *
 * @module components/collection/import/PreviewNotes
 */
import { useTranslations } from "next-intl";
import type { ImportPlan } from "@/lib/collection/import/import-plan";
import type { PreparedImport } from "@/lib/collection/import/prepare-import";

interface PreviewNotesProps {
  readonly prepared: PreparedImport;
  readonly plan: ImportPlan;
}

/** The notes, one line each; nothing when the file is kept whole. */
export function PreviewNotes(props: PreviewNotesProps) {
  const t = useTranslations("collection.import.preview");
  const notes = useNotes(props);
  if (notes.length === 0) return null;
  return (
    <section className="border-t border-[var(--line)] pt-3">
      <h3 className="font-medium">{t("notes")}</h3>
      <ul className="mt-2 list-disc space-y-1 pl-5 break-words text-[var(--text-secondary)]">
        {notes.map((note) => (
          <li key={note}>{note}</li>
        ))}
      </ul>
    </section>
  );
}

function useNotes({ prepared, plan }: PreviewNotesProps): readonly string[] {
  const t = useTranslations("collection.import.preview");
  const etched = prepared.cards.reduce(
    (copies, card) => copies + card.etchedCopies,
    0
  );
  return [
    // A condition written as the collection writes it, such as "NM", needs no word.
    ...prepared.conditions
      .filter(({ written, readAs }) => written !== readAs)
      .map(({ written, readAs, rows }) =>
        readAs === null
          ? t("conditionUnknown", { rows, written })
          : t("conditionRead", { rows, written, readAs })
      ),
    ...(etched > 0 ? [t("etched", { count: etched })] : []),
    ...(plan.conditionsKept > 0
      ? [t("conditionsKept", { count: plan.conditionsKept })]
      : []),
    ...prepared.notKept.map(({ heading, rows }) =>
      t("columnNotKept", { heading, rows })
    ),
  ];
}
