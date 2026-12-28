"use client";
/**
 * What the player chooses for the changes the main build overtook, one at a time (I-55 4.4).
 *
 * Deck building (ui), loaded with `BuildScreen`. A choice is checked here with the rules the server
 * stores it with, and shows once it is stored. A card that neither build has any more is read from
 * Scryfall first, so that keeping it does not lose it.
 *
 * @module builder/builds/use-build-review
 */
import { useState } from "react";
import { useTranslations } from "next-intl";
import { fetchCardsByIdInBatches } from "@/lib/deck/batch-fetch";
import type { BuildAddress, OpenBuild } from "@/lib/deck/builds/build-editor";
import {
  reviewBuild,
  type ReviewDecision,
} from "@/lib/deck/builds/build-review";
import { buildCardOf, type BuildCard } from "@/lib/deck/builds/build-rows";
import type { HeldChange } from "@/lib/deck/builds/build-view";
import { makeDeckCard } from "@/lib/deck/store-card-faces";
import { addCardPayload } from "@/lib/deck/store-factories";
import { pageBuilds } from "./builds-on-page";
import { heldKey, useHeldText } from "./use-held-text";
import { useRefusalText } from "./use-refusal-text";
import { useReviewFailureText } from "./use-review-failure-text";

/** What the player presses. */
export type ReviewChoice =
  | { readonly kind: "keepMine" }
  | { readonly kind: "takeMain" }
  /** That many copies instead of either. */
  | { readonly kind: "copies"; readonly quantity: number };

/** The review of one build. */
export interface BuildReviewing {
  /** Whether a choice is on its way: one at a time. */
  readonly isBusy: boolean;
  /** The change whose choice was not saved, by its key, and why. */
  readonly failure: { readonly key: string; readonly text: string } | null;
  /** Never rejects. */
  readonly choose: (held: HeldChange, choice: ReviewChoice) => Promise<void>;
}

type HeldLine = Extract<HeldChange, { target: "line" }>;

/** @returns the card in the printing the build asked for, null when Scryfall does not give it */
async function lostCard({
  lostPrinting,
  name,
  zone,
}: HeldLine): Promise<BuildCard | null> {
  if (lostPrinting === null) return null;
  try {
    // Not through the page's cache: an answer without the card would be kept for a day.
    const cards = await fetchCardsByIdInBatches([lostPrinting]);
    const card = cards.find(({ id }) => id === lostPrinting.toLowerCase());
    // The card keeps the name its line has: a decision finds its change by it.
    return card
      ? buildCardOf({ ...addCardPayload(makeDeckCard(card)), name, zone })
      : null;
  } catch {
    return null;
  }
}

const copiesOf = (
  { name, zone }: HeldLine,
  quantity: number,
  card: BuildCard | null
): ReviewDecision => ({
  kind: "edit",
  edit: { kind: "setLine", name, zone, quantity, card },
});

function decisionFor(
  held: HeldChange,
  choice: ReviewChoice,
  lost: BuildCard | null
): ReviewDecision {
  const place =
    held.target === "line"
      ? { name: held.name, zone: held.zone }
      : { slot: held.slot };
  if (choice.kind === "copies" && held.target === "line") {
    return copiesOf(held, choice.quantity, lost);
  }
  if (choice.kind === "keepMine" && held.target === "line" && lost) {
    return copiesOf(held, held.wantedQuantity, lost);
  }
  return { kind: choice.kind === "takeMain" ? "takeMain" : "keepMine", place };
}

/** @param build - the build on screen, as stored */
export function useBuildReview(
  address: BuildAddress,
  build: OpenBuild
): BuildReviewing {
  const t = useTranslations("builder.builds.held");
  const refusalText = useRefusalText();
  const failureText = useReviewFailureText();
  const { nameOf } = useHeldText();
  const [isBusy, setIsBusy] = useState(false);
  const [failure, setFailure] = useState<BuildReviewing["failure"]>(null);

  /** @returns why the choice is not stored, or null */
  const send = async (
    held: HeldChange,
    choice: ReviewChoice
  ): Promise<string | null> => {
    const isLost =
      held.target === "line" &&
      held.lostPrinting !== null &&
      choice.kind !== "takeMain";
    const lost = isLost ? await lostCard(held) : null;
    if (isLost && !lost) return t("noCard", { name: nameOf(held) });
    const decision = decisionFor(held, choice, lost);
    const { main, format, saved } = build;
    const checked = reviewBuild({ main, format, changes: saved }, [decision]);
    if (checked.kind === "refused") return refusalText(checked);
    const failed = await pageBuilds.review(address, [decision]);
    return failed && failureText(failed);
  };

  const choose: BuildReviewing["choose"] = async (held, choice) => {
    if (isBusy) return;
    setIsBusy(true);
    setFailure(null);
    try {
      const text = await send(held, choice);
      if (text !== null) setFailure({ key: heldKey(held), text });
    } finally {
      setIsBusy(false);
    }
  };
  return { isBusy, failure, choose };
}
