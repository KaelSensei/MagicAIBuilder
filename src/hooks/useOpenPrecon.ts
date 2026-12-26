"use client";
/**
 * Opens a published precon as the player's own deck, from its page (I-17
 * requirement 2.1), as the samples open (`useOpenDeckCopy`).
 *
 * The card lookup and the deck store load on the press, in a chunk of their
 * own (`precon/open-working-copy`).
 *
 * @module hooks/useOpenPrecon
 */
import { useFormatter, useTranslations } from "next-intl";
import { useOpenDeckCopy } from "@/hooks/useOpenDeckCopy";
import { onDemandPart } from "@/lib/async/on-demand-part";
import type { PreconCardLine, PreconSummary } from "@/lib/precon/catalogue";

const openWorkingCopyCode = onDemandPart("OpenWorkingCopy", () =>
  import("@/lib/precon/open-working-copy").then(
    (module) => module.openWorkingCopy
  )
);

/** A stored `YYYY-MM-DD` day, written as that day in every time zone. */
const DAY = { dateStyle: "long", timeZone: "UTC" } as const;

/** What the opening reads of a precon. */
export interface OpenablePrecon {
  readonly summary: PreconSummary;
  /** The sealed list, by printing. */
  readonly list: readonly PreconCardLine[];
}

/** @returns whether a copy is being opened, and the action, which takes the player to it */
export function useOpenPrecon({ summary, list }: OpenablePrecon) {
  const t = useTranslations("precon.deck");
  const format = useFormatter();
  const copy = useOpenDeckCopy();
  const { id, name, cardCount: count } = summary;

  const dayOf = (day: string) => format.dateTime(new Date(day), DAY);

  function open(): Promise<boolean> {
    return copy.open(id, {
      run: async (isSignedIn) => {
        await openWorkingCopyCode.load();
        const code = openWorkingCopyCode.state();
        if (code.status !== "ready") return { kind: "failed" };
        return code.value({
          list,
          isSignedIn,
          words: {
            name,
            description: t("copyDescription", {
              name,
              released: dayOf(summary.releaseDate),
              source: summary.sourceUrl,
              read: dayOf(summary.sourceReadAt),
            }),
            tags: [],
          },
        });
      },
      texts: {
        opened: t("opened", { name, count }),
        openedAside: (deck) => t("openedAside", { name, count, deck }),
        notKept: t("notKept", { name }),
        failed: t("failed", { name }),
      },
    });
  }

  return { isOpening: copy.openingId !== null, open };
}
