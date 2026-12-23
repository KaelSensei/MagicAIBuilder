import { describe, expect, it } from "vitest";
import { decodeImportText } from "./decode-file";

describe("decodeImportText", () => {
  it("reads UTF-8, and falls back to Windows-1252, which some spreadsheets still save", () => {
    expect(decodeImportText(new TextEncoder().encode("Lim-Dûl's Vault"))).toBe("Lim-Dûl's Vault");
    expect(decodeImportText(new Uint8Array([0x4c, 0x69, 0x6d, 0x2d, 0x44, 0xfb, 0x6c]))).toBe("Lim-Dûl");
  });

  it("refuses what is not text, such as a spreadsheet saved as .xlsx", () => {
    expect(decodeImportText(new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0x00, 0x00]))).toBeNull();
  });
});
