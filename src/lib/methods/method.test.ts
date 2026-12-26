/**
 * A method in the reader's language (I-34 slice 3): one language, its facts
 * filled in, and only the sources a reader can open.
 */
import { describe, expect, it } from "vitest";
import { localizeMethods, type MethodsContent } from "./method";

const CONTENT: MethodsContent = {
  methods: [
    {
      id: "share",
      name: { en: "Share", fr: "Part" },
      evidence: "data",
      shownIn: { en: "In {panel}.", fr: "Dans {panel}." },
      definition: { en: "A share.", fr: "Une part." },
      counted: { en: "Those above {limit}.", fr: "Ceux au-dessus de {limit}." },
      outOf: { en: "All {limit}.", fr: "Tous les {limit}." },
      threshold: { en: "From {limit}.", fr: "Dès {limit}." },
      limits: { en: ["Not {limit}.", "Few."], fr: ["Pas {limit}.", "Peu."] },
      sources: [
        { kind: "rule", rule: "103.5" },
        { kind: "code", file: "src/share.ts" },
        {
          kind: "page",
          path: "/help/glossary#share",
          label: { en: "Glossary", fr: "Glossaire" },
        },
      ],
    },
    {
      id: "count",
      name: { en: "Count", fr: "Compte" },
      evidence: "computed",
      shownIn: { en: "Here.", fr: "Ici." },
      definition: { en: "A count.", fr: "Un compte." },
      counted: { en: "Each.", fr: "Chacun." },
      threshold: { en: "None.", fr: "Aucun." },
      limits: { en: ["Rough."], fr: ["Approximatif."] },
      sources: [{ kind: "code", file: "src/count.ts" }],
    },
  ],
  evidence: {
    computed: { en: "ours.", fr: "le nôtre." },
    data: { en: "theirs.", fr: "le leur." },
    community: { en: "yours.", fr: "le vôtre." },
  },
  corpus: {
    paragraphs: { en: ["None yet."], fr: ["Aucun pour l’instant."] },
    suppliers: [
      {
        name: "Cards",
        url: "https://cards.test",
        supplies: { en: "the cards", fr: "les cartes" },
      },
    ],
  },
  versions: [
    { version: 2, date: "2027-01-02", changes: { en: "More.", fr: "Plus." } },
    {
      version: 1,
      date: "2026-12-26",
      changes: { en: "First.", fr: "Première." },
    },
  ],
};

describe("localizeMethods", () => {
  const french = localizeMethods(CONTENT, "fr", { panel: "Ici", limit: "7" });

  it("words a method in one language, with its facts and the sources a reader can open", () => {
    expect(french.methods[0]).toEqual({
      id: "share",
      name: "Part",
      evidence: "data",
      shownIn: "Dans Ici.",
      definition: "Une part.",
      counted: "Ceux au-dessus de 7.",
      outOf: "Tous les 7.",
      threshold: "Dès 7.",
      limits: ["Pas 7.", "Peu."],
      links: [
        { kind: "rule", rule: "103.5" },
        { kind: "page", path: "/help/glossary#share", label: "Glossaire" },
      ],
    });
  });

  it("says that a figure which is no share has no denominator", () => {
    expect(french.methods[1]?.outOf).toBeNull();
  });

  it("explains every evidence label, the site's own first", () => {
    expect(french.evidence).toEqual([
      { label: "computed", meaning: "le nôtre." },
      { label: "data", meaning: "le leur." },
      { label: "community", meaning: "le vôtre." },
    ]);
  });

  it("words the corpus and the versions, the one in force first", () => {
    expect(french.corpus).toEqual({
      paragraphs: ["Aucun pour l’instant."],
      suppliers: [
        { name: "Cards", url: "https://cards.test", supplies: "les cartes" },
      ],
    });
    expect(french.versions).toEqual([
      { version: 2, date: "2027-01-02", changes: "Plus." },
      { version: 1, date: "2026-12-26", changes: "Première." },
    ]);
  });
});
