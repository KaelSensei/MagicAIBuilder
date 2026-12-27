// @vitest-environment node
/**
 * The seeded fixture holds what the speed budgets claim to measure (I-71 spec
 * 2.3): legal 100-card decks, and the same rows on every run.
 */
import { describe, expect, it } from "vitest";
import {
  AUDITED_FIXTURE,
  performanceFixtureRows,
  seededFixtureOf,
} from "./performance-fixture";

const rows = performanceFixtureRows(AUDITED_FIXTURE);
const featured = rows.cards.filter(
  ({ deckId }) => deckId === seededFixtureOf(AUDITED_FIXTURE).featuredDeckId
);

describe("the audited fixture", () => {
  it("holds the sizes the spec names", () => {
    expect(rows.decks.filter(({ isPublic }) => isPublic)).toHaveLength(10);
    expect(rows.collection).toHaveLength(20_000);
  });

  it("features a full Commander deck: 100 cards, one commander (CR 903.5a)", () => {
    const copies = featured.reduce(
      (sum, card) => sum + (card.quantity ?? 1),
      0
    );

    expect(copies).toBe(100);
    expect(
      featured.filter(({ isCommander }) => isCommander).map(({ name }) => name)
    ).toEqual(["Atraxa, Praetors' Voice"]);
  });

  it("repeats no card but the basic lands (CR 903.5b)", () => {
    const names = featured.map(({ name }) => name);

    expect(new Set(names).size).toBe(names.length);
    expect(
      featured
        .filter(({ quantity }) => quantity !== 1)
        .map(({ name }) => name)
        .toSorted()
    ).toEqual(["Forest", "Island", "Plains", "Swamp"]);
  });

  it("reaches no other site for an image", () => {
    const images = featured.flatMap((card) => [card.imageUri, card.artCropUri]);

    expect(new Set(images)).toEqual(new Set(["/images/card-back.svg"]));
  });

  it("is the same on every run", () => {
    expect(performanceFixtureRows(AUDITED_FIXTURE)).toEqual(rows);
  });
});
