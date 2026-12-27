"use client";
/**
 * Why an edited decklist cannot be saved as written, in the player's words.
 *
 * Deck building (ui), loaded with a Bulk Edit dialog: the main build's or a build's.
 *
 * @module deck/use-bulk-edit-rejection
 */
import { useTranslations } from "next-intl";
import type { BulkEditRejection } from "@/lib/deck/bulk-edit";
import { getFormatConfig, type DeckFormat } from "@/lib/deck/formats";

/** @param format - the deck's, which some refusals name */
export function useBulkEditRejection(
  format: DeckFormat
): (rejection: BulkEditRejection) => string {
  const t = useTranslations("deck");
  return (rejection) => {
    switch (rejection.status) {
      case "unknownCards":
        return t("bulkEdit.unknownCards", {
          names: rejection.names.join(", "),
        });
      case "unknownPrintings":
        return t("bulkEdit.unknownPrintings", {
          lines: rejection.lines.join(", "),
        });
      case "bannedAsCommander":
        return t("bulkEdit.bannedAsCommander", {
          name: rejection.name,
          format: getFormatConfig(format).label,
        });
      case "invalidPartner":
        return t("bulkEdit.invalidPartner", { name: rejection.name });
      case "invalidCompanion":
        return t(`bulkEdit.invalidCompanion.${rejection.reason}`, {
          name: rejection.name,
          format: getFormatConfig(format).label,
        });
      default: {
        const exhaustive: never = rejection;
        return exhaustive;
      }
    }
  };
}
