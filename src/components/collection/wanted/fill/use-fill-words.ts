"use client";
/**
 * The sentences of filling the list that more than one place says: why it was refused, and what it
 * came to.
 *
 * Collection context (ui).
 *
 * @module components/collection/wanted/fill/use-fill-words
 */
import { useTranslations } from "next-intl";
import type { FillAnswer } from "@/lib/collection/wanted/fill/wanted-fill-requests";
import type { WantedRefusal } from "@/lib/collection/wanted/wanted-list-requests";

/** The sentence of each refusal; those of a single item never answer a fill. */
const SENTENCE_OF = {
  signedOut: "signedOut",
  tooMany: "tooMany",
  unknown: "unknown",
  notReady: "notReady",
  notFound: "notFound",
  busy: "busy",
  failed: "failed",
  gone: "failed",
  sameWish: "failed",
  otherCard: "failed",
} as const satisfies Readonly<Record<WantedRefusal, string>>;

/** What a confirmation wrote. */
export type Filled = Extract<FillAnswer, { readonly kind: "filled" }>;

/** The sentences, in the page's language. */
export interface FillWords {
  /** Without an answer to a confirmation, nobody can tell whether it was written. */
  readonly refused: (
    why: WantedRefusal,
    during: "checking" | "saving"
  ) => string;
  readonly done: (filled: Filled) => string;
  /** Nothing was saved, because the decks or the list moved. */
  readonly changed: string;
}

export function useFillWords(): FillWords {
  const t = useTranslations("collection.wanted.fill");
  return {
    changed: t("changed"),
    refused: (why, during) => {
      const sentence = SENTENCE_OF[why];
      return sentence === "failed" && during === "saving"
        ? t("refused.unsure")
        : t(`refused.${sentence}`);
    },
    done: ({ added, recounted, removed }) =>
      [
        t("done.saved"),
        ...(added > 0 ? [t("done.added", { count: added })] : []),
        ...(recounted > 0 ? [t("done.recounted", { count: recounted })] : []),
        ...(removed > 0 ? [t("done.removed", { count: removed })] : []),
      ].join(" "),
  };
}
