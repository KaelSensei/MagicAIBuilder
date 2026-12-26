"use client";
/**
 * Opens a sample deck on a press, from any page that offers one: the landing,
 * the start panel of the empty builder and the empty My Decks page (I-39
 * requirements 1.2, 3.1 and 4.1).
 *
 * The lists, the card lookup and the deck store load on the press, in a chunk
 * of their own (`onboarding/open-sample-deck`), so no page pays for them.
 *
 * @module hooks/useOpenSampleDeck
 */
import { useFormatter, useTranslations } from "next-intl";
import { useOpenDeckCopy } from "@/hooks/useOpenDeckCopy";
import { onDemandPart } from "@/lib/async/on-demand-part";
import type { SampleDeck, SampleDeckId } from "@/lib/onboarding/sample-decks";
import { FOUNDATIONS_COMMANDER } from "@/lib/precon/foundations-commander/product";

const openSampleDeckCode = onDemandPart("OpenSampleDeck", () =>
  import("@/lib/onboarding/open-sample-deck").then(
    (module) => module.openSampleDeck
  )
);

/** A stored `YYYY-MM-DD` day, written as that day in every time zone. */
const DAY = { dateStyle: "long", timeZone: "UTC" } as const;

/**
 * @returns the sample being opened, or `null`, and the action, which answers
 *   whether the sample opened (`useOpenDeckCopy`)
 */
export function useOpenSampleDeck() {
  const t = useTranslations("onboarding.sample");
  const format = useFormatter();
  const copy = useOpenDeckCopy<SampleDeckId>();

  const dayOf = (day: string) => format.dateTime(new Date(day), DAY);

  function open({ id, name }: SampleDeck): Promise<boolean> {
    return copy.open(id, {
      run: async (isSignedIn) => {
        await openSampleDeckCode.load();
        const code = openSampleDeckCode.state();
        if (code.status !== "ready") return { kind: "failed" };
        return code.value({
          id,
          isSignedIn,
          words: {
            name: t("deckName", { name }),
            description: t("deckDescription", {
              name,
              released: dayOf(FOUNDATIONS_COMMANDER.releaseDate),
              source: FOUNDATIONS_COMMANDER.sourceUrl,
              read: dayOf(FOUNDATIONS_COMMANDER.sourceReadAt),
            }),
            tags: [t("tag")],
          },
        });
      },
      texts: {
        opened: t("opened", { name }),
        openedAside: (deck) => t("openedAside", { name, deck }),
        notKept: t("notKept", { name }),
        failed: t("failed", { name }),
      },
    });
  }

  return { openingId: copy.openingId, open };
}
