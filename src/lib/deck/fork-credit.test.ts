/** Whom a copied deck's page credits (I-36 requirement 6.3). */
import { describe, expect, it } from "vitest";
import { forkCreditOf } from "./fork-credit";

/** The names a copy stored when it was made. */
const COPY = {
  forkedFromDeckId: "original-1",
  forkedFromDeckName: "Old deck name",
  forkedFromUserName: "Old author name",
};

const NOT_A_COPY = {
  forkedFromDeckId: null,
  forkedFromDeckName: null,
  forkedFromUserName: null,
};

describe("forkCreditOf", () => {
  it("names a public original as it stands today, linked to its page", () => {
    expect(forkCreditOf(COPY, { name: "Turbo Naus", author: "Alex" })).toEqual({
      name: "Turbo Naus",
      author: "Alex",
      linkedDeckId: "original-1",
    });
  });

  it("does not credit a public original's stored author when it has none today", () => {
    expect(
      forkCreditOf(COPY, { name: "Turbo Naus", author: null })
    ).toMatchObject({ author: null });
  });

  it("falls back to the stored names, without a link, when no public original is found", () => {
    expect(forkCreditOf(COPY, null)).toEqual({
      name: "Old deck name",
      author: "Old author name",
      linkedDeckId: null,
    });
  });

  it("names the build it was copied from beside a public original only (I-55 9.5)", () => {
    const build = { slug: "table-b2", name: "Table B2" };

    expect(
      forkCreditOf(COPY, { name: "Turbo Naus", author: "Alex" }, build)
    ).toMatchObject({ name: "Turbo Naus", build });
    expect(forkCreditOf(COPY, null, build)).not.toHaveProperty("build");
  });

  it("credits nobody when the copy stored no name and no public original is found", () => {
    expect(
      forkCreditOf({ ...COPY, forkedFromDeckName: null }, null)
    ).toBeNull();
  });

  it("credits nobody for a deck that is not a copy", () => {
    expect(forkCreditOf(NOT_A_COPY, null)).toBeNull();
  });
});
