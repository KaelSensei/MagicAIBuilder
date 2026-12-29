"use client";
/**
 * Prints the checklist of a project, alone and in black on white (I-113 4.3).
 *
 * Deck building context (ui), loaded with `ChecklistDialog`.
 *
 * @module components/deck/projects/use-print-checklist
 */
import { useFormatter, useLocale, useTranslations } from "next-intl";
import {
  checklistPaperHtml,
  type ChecklistPaperRow,
} from "@/lib/deck/projects/checklist-paper";
import {
  slotContentOf,
  type ChecklistKind,
} from "@/lib/deck/projects/project-checklist";
import type {
  Misfit,
  ProjectView,
  SlotView,
} from "@/lib/deck/projects/project-view";
import { printHtmlDocument } from "@/lib/print-html-document";
import { useCommanderNames, useIdentityWords } from "./use-project-words";

/** @returns what prints the checklist of this project, blank or filled */
export function usePrintChecklist(
  project: ProjectView
): (kind: ChecklistKind) => void {
  const lang = useLocale();
  const t = useTranslations("projects");
  const format = useFormatter();
  const identityWords = useIdentityWords();
  const commanderNames = useCommanderNames();

  const blankRow = ({ identity, key }: SlotView): ChecklistPaperRow => ({
    state: null,
    identity: identityWords(identity),
    letters: key,
    deck: "",
    details: [],
  });
  const misfitWords = (misfit: Misfit | null): string => {
    if (misfit === null) return "";
    return misfit.kind === "otherIdentity"
      ? t("checklist.otherIdentity", {
          identity: identityWords(misfit.identity),
        })
      : t("checklist.otherFormat");
  };
  const filledRow = (slot: SlotView): ChecklistPaperRow => {
    const { deck, commanders, note, misfit } = slotContentOf(slot);
    return {
      ...blankRow(slot),
      state: t(`state.${slot.state}`),
      deck,
      details: [commanderNames(commanders), note, misfitWords(misfit)].filter(
        (detail) => detail !== ""
      ),
    };
  };
  return (kind) => {
    const isBlank = kind === "blank";
    printHtmlDocument(
      checklistPaperHtml({
        lang,
        projectName: project.name,
        title: t(`template.${project.template}`),
        // A blank list is the same whatever the player has, and whenever it is printed.
        notes: isBlank
          ? []
          : [
              t("progress", { ...project.progress }),
              format.dateTime(new Date(), { dateStyle: "long" }),
            ],
        columns: [
          t(isBlank ? "checklist.columns.done" : "checklist.columns.state"),
          t("checklist.columns.identity"),
          t("checklist.columns.letters"),
          t("checklist.columns.deck"),
        ],
        rows: project.slots.map(isBlank ? blankRow : filledRow),
      })
    );
  };
}
