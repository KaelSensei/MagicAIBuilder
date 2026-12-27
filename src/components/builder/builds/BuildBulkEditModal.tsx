"use client";
/**
 * Bulk Edit of a build: its whole list as plain text (`BulkEditDialog`), saved in full or not at all
 * (I-55 3.5).
 *
 * Deck building (ui), loaded on demand by `BuildBulkEditSlot`. The list becomes one edit of the
 * build, so it leaves in one request and one undo takes it back.
 *
 * @module builder/builds/BuildBulkEditModal
 */
import { useMemo, useRef } from "react";
import { useTranslations } from "next-intl";
import { bulkEditFailureMessageKey } from "@/components/deck/bulk-edit-failure";
import { BulkEditDialog } from "@/components/deck/BulkEditDialog";
import { useBulkEditRejection } from "@/components/deck/use-bulk-edit-rejection";
import type {
  EditedList,
  ListSaveOutcome,
} from "@/components/deck/use-edited-list";
import {
  editFromList,
  type ListRejection,
} from "@/lib/deck/builds/build-bulk-edit";
import { deckOfBuild } from "@/lib/deck/builds/build-deck";
import type { BuildAddress } from "@/lib/deck/builds/build-editor";
import type { EditableBuild, RefusedEdit } from "@/lib/deck/builds/build-edit";
import { MAX_CHANGES_PER_BUILD } from "@/lib/deck/builds/build-limits";
import { outcomeOf } from "@/lib/deck/builds/edit-outcome";
import { logger } from "@/lib/logger";
import { printingsByRule } from "@/lib/printing/ask-printing-rule";
import { pageBuilds } from "./builds-on-page";
import { ownedPrinting } from "./card-printings";
import { useRefusalText } from "./use-refusal-text";

/** Props of {@link BuildBulkEditModal}. */
export interface BuildBulkEditModalProps {
  readonly address: BuildAddress;
  /** The build's name. */
  readonly name: string;
  /** The build as its screen shows it. */
  readonly cards: EditableBuild;
  readonly open: boolean;
  /** Must keep its identity across renders, as a state setter does. */
  readonly onOpenChange: (open: boolean) => void;
}

/** The build as text, controlled by its host. */
export function BuildBulkEditModal({
  address,
  name,
  cards,
  open,
  onOpenChange,
}: BuildBulkEditModalProps) {
  const t = useTranslations("builder.builds.bulkEdit");
  const tDeck = useTranslations("deck");
  const deck = useMemo(() => deckOfBuild(cards, name), [cards, name]);
  const rejectionText = useRejectionText(deck.format);
  const refusalText = useRefusalText();
  // What the player typed over. Compared with the build as it is now, their text would take out the
  // cards the main build gained while they typed.
  const typedOver = useRef(cards);

  const messageOf = (refused: RefusedEdit): string =>
    refused.reason === "too-many-changes"
      ? t("tooManyChanges", { limit: MAX_CHANGES_PER_BUILD })
      : t("notSaved", { reason: refusalText(refused) });

  async function save(
    { parsed, isTyped }: EditedList,
    tell: (message: string) => void
  ): Promise<ListSaveOutcome> {
    const list = await editFromList(
      isTyped ? typedOver.current : cards,
      parsed,
      {
        ownedPrinting,
        printingsByRule: async (names) =>
          (await printingsByRule(address.deckId, names)).byName,
        onLookUp: (count) => tell(tDeck("import.validating", { count })),
      }
    );
    if (list.status === "unchanged") return { kind: "saved" };
    if (list.status !== "ready") {
      return { kind: "refused", message: rejectionText(list) };
    }
    tell(tDeck("bulkEdit.saving"));
    const refused = pageBuilds.edit(address, list.edit);
    if (refused) return { kind: "refused", message: messageOf(refused) };
    const outcome = await outcomeOf(pageBuilds.entries, address, list.edit);
    switch (outcome) {
      case "saved":
        return { kind: "saved" };
      case "waiting":
        // The build shows the list, and its notice says why it is not stored yet.
        return { kind: "handedOver" };
      case "dropped":
        return { kind: "refused", message: t("dropped") };
      default: {
        const unknown: never = outcome;
        return unknown;
      }
    }
  }

  return (
    <BulkEditDialog
      title={tDeck("bulkEdit.title", { name })}
      deck={deck}
      open={open}
      onOpenChange={onOpenChange}
      onTypingStart={() => {
        typedOver.current = cards;
      }}
      onSave={async (list, tell) => {
        try {
          return await save(list, tell);
        } catch (err) {
          logger.error("Unexpected error", "BuildBulkEditModal.save", err);
          return {
            kind: "refused",
            message: tDeck(bulkEditFailureMessageKey(err)),
          };
        }
      }}
    />
  );
}

/** The main build's words for its own refusals, and the ones only a build has. */
function useRejectionText(
  format: Parameters<typeof useBulkEditRejection>[0]
): (rejection: ListRejection) => string {
  const t = useTranslations("builder.builds.bulkEdit");
  const asInMain = useBulkEditRejection(format);
  return (rejection) => {
    switch (rejection.status) {
      case "unreadLines":
        return t("unreadLines", { lines: rejection.lines.join(", ") });
      case "twoPrintings":
        return t("twoPrintings", { name: rejection.name });
      case "slotPrinting":
        return t("slotPrinting", { name: rejection.name });
      default:
        return asInMain(rejection);
    }
  };
}
