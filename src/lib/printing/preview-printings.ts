/**
 * The printing a rule gives to each previewed card (I-57 requirement 7.2).
 *
 * Deck building, server only. The player's own copies are left aside: the
 * preview shows the rule, the same for everybody.
 *
 * @module printing/preview-printings
 */
import "server-only";
import { getCardImageUri } from "@/lib/scryfall/images";
import { priceUsdOf } from "@/lib/scryfall/price";
import { PREVIEW_CARD_NAMES, type PreviewedCard } from "./printing-preview";
import type { PrintingRule } from "./printing-rule";
import { printingTreatments } from "./printing-treatments";
import { resolvePrintings, type PrintingResolution } from "./resolve-printings";

function previewOf(
  name: string,
  resolution: PrintingResolution | undefined
): PreviewedCard {
  if (resolution?.kind !== "chosen") {
    return { name, kind: resolution?.kind ?? "unavailable" };
  }
  const { printing } = resolution;
  return {
    kind: "chosen",
    name,
    imageUri: getCardImageUri(printing),
    setCode: printing.set ?? "",
    setName: printing.set_name ?? "",
    collectorNumber: printing.collector_number ?? "",
    priceUsd: priceUsdOf(printing),
    treatments: printingTreatments(printing),
    brokenExclusions:
      resolution.source === "fallback" ? resolution.brokenExclusions : [],
  };
}

/**
 * @param rule - the rule to show, saved or not
 * @returns the previewed cards, always in the same order
 */
export async function previewPrintings(
  rule: PrintingRule
): Promise<readonly PreviewedCard[]> {
  const resolutions = await resolvePrintings(PREVIEW_CARD_NAMES, rule);
  return PREVIEW_CARD_NAMES.map((name) =>
    previewOf(name, resolutions.get(name))
  );
}
