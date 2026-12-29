"use client";
/**
 * The sentences of a paste that more than one place says: why it was refused, and what it came to.
 *
 * Collection context (ui).
 *
 * @module components/collection/wanted/use-paste-words
 */
import { useTranslations } from "next-intl";
import type { WantedRefusal } from "@/lib/collection/wanted/wanted-list-requests";

/** The sentence of each refusal; those of a single item never answer a paste. */
const SENTENCE_OF = {
  signedOut: "signedOut",
  tooMany: "tooMany",
  gone: "gone",
  unknown: "unknown",
  notReady: "notReady",
  failed: "failed",
  notFound: "failed",
  sameWish: "failed",
  otherCard: "failed",
  busy: "failed",
} as const satisfies Readonly<Record<WantedRefusal, string>>;

/** The sentences, in the page's language. */
export interface PasteWords {
  /** Without an answer to an addition, nobody can tell whether it was made. */
  readonly refused: (
    why: WantedRefusal,
    during: "checking" | "adding"
  ) => string;
  readonly done: (added: number, listed: number) => string;
}

export function usePasteWords(): PasteWords {
  const t = useTranslations("collection.wanted.paste");
  return {
    refused: (why, during) => {
      const sentence = SENTENCE_OF[why];
      return sentence === "failed" && during === "adding"
        ? t("refused.unsure")
        : t(`refused.${sentence}`);
    },
    done: (added, listed) =>
      [
        t("done", { count: added }),
        ...(listed > 0 ? [t("doneListed", { count: listed })] : []),
      ].join(" "),
  };
}
