/**
 * Which export targets the export dialog labels untested (I-50 requirements
 * 1.4 and 5.5): a play-online destination whose `v1` fixture no person has
 * imported into its client.
 */
import { describe, expect, it } from "vitest";
import {
  VERIFIED_IMPORTS,
  isUntested,
  type VerifiedImports,
} from "@/lib/deck/export";

describe("isUntested", () => {
  it("labels a play-online destination with no recorded import untested", () => {
    expect(isUntested("mtgo")).toBe(true);
  });

  // I-50 3.7: the deck sites' exports stay I-10's; the "Play online" panel
  // (5.1) holds webcam and browser tables, desktop clients and Wizards clients.
  it("never labels a deck site's export, such as Moxfield's, untested", () => {
    expect(isUntested("moxfield")).toBe(false);
  });

  it("stops labelling a destination once a person records importing its file", () => {
    const imports: VerifiedImports = {
      ...VERIFIED_IMPORTS,
      mtgo: { client: "Magic Online, 2026-12-10 build", date: "2026-12-10" },
    };

    expect(isUntested("mtgo", imports)).toBe(false);
  });
});
