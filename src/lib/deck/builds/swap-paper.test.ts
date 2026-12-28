/**
 * The printed swap kit and sheets (I-55 7.4): what the paper says, read back as a browser does.
 */
import { describe, expect, it } from "vitest";
import { swapPaperHtml, type SwapPaper } from "./swap-paper";

const PAPER: SwapPaper = {
  lang: "fr",
  deckName: "Rats & <b>Cie</b>",
  date: "28 décembre 2026",
  sheets: [
    {
      title: "À emporter",
      notes: ["Table B2 : 1 changement à vérifier."],
      groups: [
        {
          title: "Cartes (1)",
          lines: [{ quantity: 2, name: "Fire // Ice", note: "Table B2" }],
        },
      ],
    },
    {
      title: "De Principale à Table B2",
      notes: [],
      groups: [
        { title: "À retirer (0)", lines: [] },
        {
          title: "À ajouter (1)",
          lines: [{ quantity: 1, name: "<i>Opt</i>", note: null }],
        },
      ],
    },
  ],
};
const read = (paper: SwapPaper) =>
  new DOMParser().parseFromString(swapPaperHtml(paper), "text/html");
const texts = (from: ParentNode, selector: string) =>
  [...from.querySelectorAll(selector)].map((element) =>
    element.textContent?.replaceAll(/\s+/g, " ").trim()
  );

describe("swapPaperHtml", () => {
  it("heads every sheet with the deck, what it is for and the date", () => {
    const page = read(PAPER);

    // Without it, a browser lays the page out in quirks mode.
    expect(swapPaperHtml(PAPER)).toMatch(/^<!DOCTYPE html>/);
    expect(page.documentElement.lang).toBe("fr");
    expect(page.title).toBe("Rats & <b>Cie</b>");
    expect(
      [...page.querySelectorAll("section")].map((sheet) => [
        ...texts(sheet, "header > *"),
        ...texts(sheet, ".note"),
      ])
    ).toEqual([
      [
        "Rats & <b>Cie</b>",
        "À emporter",
        "28 décembre 2026",
        "Table B2 : 1 changement à vérifier.",
      ],
      ["Rats & <b>Cie</b>", "De Principale à Table B2", "28 décembre 2026"],
    ]);
  });

  it("gives each card a box, its copies, its whole name and what else to know", () => {
    const page = read(PAPER);

    expect(texts(page, "li")).toEqual([
      "2 Fire // Ice (Table B2)",
      "1 <i>Opt</i>",
    ]);
    expect(page.querySelectorAll("li > .box")).toHaveLength(2);
    expect(page.querySelectorAll("b, i")).toHaveLength(0);
  });

  it("prints no title without a card under it", () => {
    expect(texts(read(PAPER), "h3")).toEqual(["Cartes (1)", "À ajouter (1)"]);
  });

  it("prints black on white, each sheet on its own page, and cuts no name", () => {
    const style = read(PAPER).querySelector("style")?.textContent ?? "";

    expect(style).toContain("color: #000; background: #fff;");
    expect(style).toContain("section + section { break-before: page; }");
    expect(style).toContain("overflow-wrap: anywhere;");
    // A border prints; a background may not.
    expect(style).toMatch(/\.box \{[^}]*border: [^}]*solid #000;/);
    expect(style).not.toMatch(/nowrap|ellipsis|overflow: hidden/);
  });
});
