"use client";
/**
 * Why no build was created, and what the player can do about it.
 *
 * Deck building (ui), loaded with `BuildsDialog`.
 *
 * @module builder/builds/NewBuildFailure
 */
import { useTranslations } from "next-intl";
import { ErrorLine } from "@/components/ui/ErrorLine";
import type { NewBuildFailureReason } from "./use-new-build";

const MESSAGES = {
  "main-changed": "create.mainChanged",
  "name-taken": "dialog.nameTaken",
  "empty-list": "create.emptyList",
  "no-card-data": "create.noCardData",
  "name-needed": "create.nameNeeded",
  "list-needed": "create.listNeeded",
  "deck-needed": "create.deckNeeded",
  "source-deck-not-found": "create.deckNotFound",
  "same-deck": "create.sameDeck",
  "other-format": "create.otherFormat",
  signedOut: "dialog.signedOut",
  tooMany: "dialog.tooMany",
  other: "create.failed",
} as const;

/** The reason in words, with the cards and the lines of a list that could not be read. */
export function NewBuildFailure({
  failure,
}: {
  readonly failure: NewBuildFailureReason;
}) {
  const t = useTranslations("builder.builds");
  switch (failure.reason) {
    case "unread-lines": {
      const { unknownCards, unreadLines } = failure;
      return (
        <div
          role="alert"
          className="space-y-1 text-sm text-[var(--tone-danger)] [overflow-wrap:anywhere]"
        >
          <p>{t("create.nothingCreated")}</p>
          {unknownCards.length > 0 && (
            <p>
              {t("create.unknownCards", { names: unknownCards.join(", ") })}
            </p>
          )}
          {unreadLines.length > 0 && (
            <p>{t("create.unreadLines", { lines: unreadLines.join(", ") })}</p>
          )}
        </div>
      );
    }
    case "swaps-do-not-fit":
      return (
        <ErrorLine className="text-sm [overflow-wrap:anywhere]">
          {t("create.swapsDoNotFit", { lines: failure.lines.join(", ") })}
        </ErrorLine>
      );
    case "too-many-builds":
      return (
        <ErrorLine className="text-sm">
          {t("create.tooManyBuilds", { limit: failure.limit })}
        </ErrorLine>
      );
    case "list-too-long":
      return (
        <ErrorLine className="text-sm">
          {t("create.listTooLong", { limit: failure.limit })}
        </ErrorLine>
      );
    case "too-many-changes":
      return (
        <ErrorLine className="text-sm">
          {t("create.tooManyChanges", {
            changes: failure.changes,
            limit: failure.limit,
          })}
        </ErrorLine>
      );
    default:
      return (
        <ErrorLine className="text-sm">{t(MESSAGES[failure.reason])}</ErrorLine>
      );
  }
}
