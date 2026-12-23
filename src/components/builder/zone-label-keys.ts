/**
 * The words of the deck's zones, as the zone tabs show them.
 *
 * @module builder/zone-label-keys
 */
import type { DeckZone } from "@/lib/deck/types";

/** The `builder.zones` label of each zone. */
export const ZONE_LABEL_KEYS: Readonly<
  Record<DeckZone, "main" | "sideboard" | "considering">
> = {
  main: "main",
  sideboard: "sideboard",
  maybeboard: "considering",
};
