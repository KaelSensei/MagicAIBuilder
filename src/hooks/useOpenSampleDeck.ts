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
import { useRef, useState } from "react";
import { getSession, useSession } from "next-auth/react";
import { useFormatter, useTranslations } from "next-intl";
import { useToastStore } from "@/hooks/useToast";
import { useRouter } from "@/i18n/navigation";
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
 * @returns the sample being opened, or `null`, and the action. It leads to the
 *   builder and says so in a toast, which a screen reader announces; a failure
 *   is said the same way and changes nothing. A press while one opens is
 *   ignored. `open` answers whether the sample opened
 */
export function useOpenSampleDeck() {
  const t = useTranslations("onboarding.sample");
  const format = useFormatter();
  const router = useRouter();
  const { status } = useSession();
  const addToast = useToastStore((state) => state.add);
  const isOpening = useRef(false);
  const [openingId, setOpeningId] = useState<SampleDeckId | null>(null);

  const dayOf = (day: string) => format.dateTime(new Date(day), DAY);

  /** Whether the visitor has an account session. A press can come before it has answered. */
  async function isSignedIn(): Promise<boolean> {
    if (status !== "loading") return status === "authenticated";
    return (await getSession()) !== null;
  }

  async function openOnce({ id, name }: SampleDeck): Promise<boolean> {
    await openSampleDeckCode.load();
    const code = openSampleDeckCode.state();
    if (code.status !== "ready") {
      addToast("error", t("failed", { name }));
      return false;
    }
    const outcome = await code.value({
      id,
      isSignedIn: await isSignedIn(),
      words: {
        name: t("deckName", { name }),
        description: t("deckDescription", {
          name,
          released: dayOf(FOUNDATIONS_COMMANDER.releaseDate),
          source: FOUNDATIONS_COMMANDER.sourceUrl,
          read: dayOf(FOUNDATIONS_COMMANDER.sourceReadAt),
        }),
        tag: t("tag"),
      },
    });
    if (outcome.kind !== "opened") {
      addToast("error", t(outcome.kind, { name }));
      return false;
    }
    addToast(
      "success",
      outcome.setAside === null
        ? t("opened", { name })
        : t("openedAside", { name, deck: outcome.setAside })
    );
    router.push(`/builder/${outcome.deckId}`);
    return true;
  }

  async function open(sample: SampleDeck): Promise<boolean> {
    if (isOpening.current) return false;
    isOpening.current = true;
    setOpeningId(sample.id);
    const opened = await openOnce(sample);
    // Once open, the page is on its way out: a press meanwhile must not make a second copy.
    if (!opened) {
      isOpening.current = false;
      setOpeningId(null);
    }
    return opened;
  }

  return { openingId, open };
}
