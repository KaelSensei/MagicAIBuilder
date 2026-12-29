/** Lines that ask for the same wish, made one (I-56 1.6, scenario 5). Solitary: pure. */
import { describe, expect, it } from "vitest";
import { gatherWishes } from "./gather-wishes";
import { aWish } from "./testing/wanted-item-store-contract";

describe("the wishes of a paste", () => {
  it("adds up the copies of one wish where it first stands, whatever printing pictures it", () => {
    const ring = aWish("Sol Ring", { quantity: 2 });
    const bolt = aWish("Bolt");
    const again = aWish("Sol Ring", { quantity: 3, scryfallId: "other" });

    expect(gatherWishes([ring, bolt, again])).toEqual([
      { wish: { ...ring, quantity: 5 }, isCut: false },
      { wish: bolt, isCut: false },
    ]);
  });

  it("keeps apart what is not the same wish", () => {
    const any = aWish("Sol Ring");
    const foil = aWish("Sol Ring", { finish: "foil" });
    const exact = aWish("Sol Ring", { strictness: "exact" });
    expect(gatherWishes([any, foil, exact])).toHaveLength(3);
  });

  it.each([
    [[50, 49], 99, false],
    [[50, 50], 99, true],
    [[100], 99, true],
    [[Infinity], 99, true],
  ])(
    "bounds %j copies to %i, and says whether it cut",
    (asked, kept, isCut) => {
      const wishes = asked.map((quantity) => aWish("Island", { quantity }));
      expect(gatherWishes(wishes)).toEqual([
        { wish: aWish("Island", { quantity: kept }), isCut },
      ]);
    }
  );
});
