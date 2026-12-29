/** A Scryfall card read as a printing to want, when Scryfall leaves fields out (I-56 slice 1). */
import { expect, it } from "vitest";
import { aScryfallCard } from "@/test/builders/scryfall";
import { printingOfCard } from "./printing-of-card";

it("leaves the set and the number empty when Scryfall gives none", () => {
  const card = aScryfallCard({
    oracle_id: "oracle-1",
    set: undefined,
    set_name: undefined,
    collector_number: undefined,
  });

  expect(printingOfCard(card, new Date())).toMatchObject({
    facts: { state: "served", setName: "" },
    printing: { setCode: "", collectorNumber: "" },
  });
});
