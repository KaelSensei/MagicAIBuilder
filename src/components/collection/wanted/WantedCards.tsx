"use client";
/**
 * The cards of the wanted list, in the player's order: each one as a line, as its form while it is
 * changed, or as the line its removal leaves.
 *
 * Collection context (ui).
 *
 * @module components/collection/wanted/WantedCards
 */
import { useTranslations } from "next-intl";
import type { WantedListWrites } from "@/hooks/useWantedList";
import {
  formPrintingOf,
  formValuesOf,
} from "@/lib/collection/wanted/wanted-form";
import type {
  WantedEntry,
  WantedListView,
} from "@/lib/collection/wanted/wanted-list-view";
import { RemovedCard } from "./RemovedCard";
import { editButtonId, useWantedRowActions } from "./use-wanted-row-actions";
import { WantedCard } from "./WantedCard";
import { WantedForm } from "./WantedForm";

interface WantedCardsProps {
  readonly view: WantedListView;
  readonly writes: WantedListWrites;
  /** Says a sentence to a screen reader. */
  readonly onSay: (sentence: string) => void;
}

export function WantedCards({ view, writes, onSay }: WantedCardsProps) {
  const t = useTranslations("collection.wanted");
  const actions = useWantedRowActions({ total: view.total, writes, onSay });
  const items = view.entries.filter(({ isRemoved }) => !isRemoved);

  const contentOf = (entry: WantedEntry) => {
    const { row, isRemoved } = entry;
    const { id, cardName } = row.item;
    if (isRemoved) {
      return <RemovedCard name={cardName} onUndo={() => actions.undo(row)} />;
    }
    if (id === actions.editedId) {
      return (
        <WantedForm
          heading={t("form.editing", { name: cardName })}
          initial={{
            values: formValuesOf(row.item),
            printing: formPrintingOf(row),
          }}
          submitLabel={t("form.save")}
          onSubmit={(fields, printing) => actions.save(row, fields, printing)}
          onCancel={() => actions.closeForm(row)}
        />
      );
    }
    return (
      <WantedCard
        row={row}
        editButtonId={editButtonId(id)}
        isFirst={entry === items.at(0)}
        isLast={entry === items.at(-1)}
        onMove={(direction) => void actions.move(row, direction)}
        onEdit={() => actions.edit(row)}
        onRemove={() => void actions.remove(row)}
      />
    );
  };

  return (
    <ol className="divide-y divide-[var(--line)] rounded-[var(--lumen-radius-xl)] border border-[var(--line)] bg-[var(--surface)] px-3 sm:px-4">
      {view.entries.map((entry) => (
        <li key={entry.row.item.id} className="py-4">
          {contentOf(entry)}
        </li>
      ))}
    </ol>
  );
}
