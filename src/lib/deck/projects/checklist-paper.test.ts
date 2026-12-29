/**
 * The printed checklist of a project (I-113 4.3): what the paper says, read back as a browser does.
 */
import { expect, it } from "vitest";
import { checklistPaperHtml, type ChecklistPaper } from "./checklist-paper";

const PAPER: ChecklistPaper = {
  lang: "fr",
  projectName: "Un <b>de</b> chaque",
  title: "Les 10 paires de couleurs",
  notes: ["29 décembre 2026"],
  columns: ["Fait", "Identité de couleur", "Lettres", "Deck et commandant"],
  rows: [
    {
      state: null,
      identity: "Blanc, Bleu",
      letters: "WU",
      deck: "",
      details: [],
    },
    {
      state: null,
      identity: "Bleu, Noir",
      letters: "UB",
      deck: "",
      details: [],
    },
  ],
};
const read = (paper: ChecklistPaper) =>
  new DOMParser().parseFromString(checklistPaperHtml(paper), "text/html");
const texts = (from: ParentNode, selector: string) =>
  [...from.querySelectorAll(selector)].map((element) => element.textContent);

it("names the project, its slots and what else to know, as they were typed", () => {
  const page = read(PAPER);

  expect(page.documentElement.lang).toBe("fr");
  expect(page.title).toBe("Un <b>de</b> chaque");
  expect(texts(page, "header > *")).toEqual([
    "Un <b>de</b> chaque",
    "Les 10 paires de couleurs",
    "29 décembre 2026",
  ]);
});

it("blank, has a box and room to write for each slot, under headings each page repeats", () => {
  const page = read(PAPER);

  expect(texts(page, "thead th")).toEqual(PAPER.columns);
  expect(
    [...page.querySelectorAll("tbody tr")].map((row) => texts(row, "th, td"))
  ).toEqual([
    ["", "Blanc, Bleu", "WU", ""],
    ["", "Bleu, Noir", "UB", ""],
  ]);
  expect(page.querySelectorAll("tbody td:first-child > .box")).toHaveLength(2);
});

it("filled, says the state of each slot in words, its deck and what else it holds", () => {
  const page = read({
    ...PAPER,
    rows: [
      {
        state: "Construit",
        identity: "Blanc, Bleu",
        letters: "WU",
        deck: "Vol & <i>brume</i>",
        details: ["Brago, King Eternal"],
      },
      {
        state: "Prévu",
        identity: "Bleu, Noir",
        letters: "UB",
        deck: "",
        details: ["Talrand, Sky Summoner", "<b>contresorts</b>"],
      },
      {
        state: "Écarté",
        identity: "Noir, Rouge",
        letters: "BR",
        deck: "",
        details: [],
      },
    ],
  });

  expect(texts(page, "tbody td:first-child")).toEqual([
    "Construit",
    "Prévu",
    "Écarté",
  ]);
  expect(
    [...page.querySelectorAll("tbody td:last-child")].map((cell) =>
      texts(cell, "div")
    )
  ).toEqual([
    ["Vol & <i>brume</i>", "Brago, King Eternal"],
    ["Talrand, Sky Summoner", "<b>contresorts</b>"],
    [],
  ]);
  expect(page.querySelectorAll(".box, i, b")).toHaveLength(0);
});

it("cuts no slot in two, repeats the headings on each page and breaks long names", () => {
  const style = read(PAPER).querySelector("style")?.textContent ?? "";

  expect(style).toContain("color: #000; background: #fff;");
  expect(style).toContain("tr { break-inside: avoid; }");
  expect(style).toContain("thead { display: table-header-group; }");
  expect(style).toContain("h1, h2 { overflow-wrap: anywhere; }");
  expect(style).toMatch(/td:last-child \{[^}]*overflow-wrap: anywhere;/);
});
