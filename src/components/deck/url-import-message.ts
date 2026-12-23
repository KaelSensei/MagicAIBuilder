/**
 * Words a failed URL import, and what a source says of its deck's format, in the player's
 * language (I-10 AC-10-02).
 *
 * @module components/deck/url-import-message
 */
import type { useTranslations } from "next-intl";
import type { UrlImportFailure } from "@/lib/import/url-import-failure";
import type { FormatNotice } from "@/lib/import/url-import";

/** Translator scoped to `deck.import`. */
type ImportMessages = ReturnType<typeof useTranslations<"deck.import">>;

/**
 * Why the deck was not imported, and the way on.
 *
 * @param t - translator scoped to `deck.import`
 * @param failure - the failure, as the route answered it or the browser met it
 * @param sources - the supported sites, as the panel lists them
 */
export function urlImportFailureMessage(
  t: ImportMessages,
  failure: UrlImportFailure,
  sources: string
): string {
  const tab = t("tabText");
  switch (failure) {
    case "source_not_recognised":
      return t("url.notRecognised", { sources });
    case "deck_not_found":
      return t("url.failure.deckNotFound");
    case "deck_private":
      return t("url.failure.deckPrivate", { tab });
    case "no_cards":
      return t("url.failure.noCards");
    case "source_blocked":
      return t("url.failure.sourceBlocked", { tab });
    case "source_unavailable":
      return t("url.failure.sourceUnavailable");
    case "moxfield_refused":
      return t("moxfieldRefused", { tab });
    case "rate_limited":
      return t("url.failure.rateLimited");
    case "invalid_address":
      return t("url.failure.invalidAddress", { tab });
    case "no_answer":
      return t("url.failure.noAnswer");
    case "import_failed":
      return t("url.importFailed");
    default: {
      const exhaustive: never = failure;
      return exhaustive;
    }
  }
}

/**
 * What the player should know of the deck's format before importing it.
 *
 * @param t - translator scoped to `deck.import`
 * @param notice - what its source says
 */
export function formatNoticeMessage(
  t: ImportMessages,
  notice: FormatNotice
): string {
  switch (notice.kind) {
    case "other-format":
      return t("url.notice.otherFormat", { format: notice.format });
    case "not-commander":
      return t("url.notice.notCommander");
    case "average-deck":
      return t("url.notice.averageDeck");
    default: {
      const exhaustive: never = notice;
      return exhaustive;
    }
  }
}
