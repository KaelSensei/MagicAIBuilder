import { describe, expect, it } from "vitest";
import { localizeReleases, releaseAnchor, type Release } from "./release-note";

const RELEASES: readonly Release[] = [
  {
    version: "0.2.0",
    releasedOn: "2026-12-25",
    notes: [
      {
        kind: "new",
        text: {
          en: "Import your collection.",
          fr: "Importez votre collection.",
        },
        link: { href: "/collection", label: { en: "Open it", fr: "L’ouvrir" } },
      },
      { kind: "fixed", text: { en: "Undo works.", fr: "Annuler fonctionne." } },
    ],
  },
];

describe("localizeReleases", () => {
  it("keeps one language, and nothing of the other", () => {
    expect(localizeReleases(RELEASES, "fr")).toEqual([
      {
        version: "0.2.0",
        releasedOn: "2026-12-25",
        notes: [
          {
            kind: "new",
            text: "Importez votre collection.",
            link: { href: "/collection", label: "L’ouvrir" },
          },
          { kind: "fixed", text: "Annuler fonctionne." },
        ],
      },
    ]);
  });
});

describe("releaseAnchor", () => {
  it("keeps the form feed readers already know", () => {
    expect(releaseAnchor("0.2.0")).toBe("v0.2.0");
  });
});
