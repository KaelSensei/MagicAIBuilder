/**
 * The swap kit as text and as CSV, to take to a shopping list or a spreadsheet (I-55 7.4).
 *
 * Deck interchange, pure. Both are in English whatever the page's language, like the swap list.
 *
 * @module deck/builds/swap-kit-text
 */
import { csvText } from "@/lib/csv";
import type { KitCard } from "./swap-kit";
import { BYTE_ORDER_MARK } from "./swap-list";

/** @returns a plain decklist, one line per card; empty for an empty kit */
export const swapKitText = (kit: readonly KitCard[]): string =>
  kit.map(({ quantity, card: { name } }) => `${quantity} ${name}`).join("\n");

const CSV_HEADER = "Name,Quantity,Builds,Scryfall ID";

/** @returns one row per card, with the builds that need it and its printing */
export const swapKitCsv = (kit: readonly KitCard[]): string =>
  BYTE_ORDER_MARK +
  [
    CSV_HEADER,
    ...kit.map(({ card: { name, scryfallId }, quantity, builds }) =>
      [
        csvText(name),
        quantity,
        csvText(builds.join("; ")),
        csvText(scryfallId),
      ].join(",")
    ),
  ].join("\n");
