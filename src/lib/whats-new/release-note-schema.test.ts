import { describe, expect, it } from "vitest";
import { releaseListSchema } from "./release-note-schema";

/** A release that passes, for a test to spoil one part of. */
const RELEASE = {
  version: "0.2.0",
  releasedOn: "2026-12-25",
  notes: [
    { kind: "new", text: { en: "Playtest a deck.", fr: "Testez un deck." } },
  ],
};

const NOTE = RELEASE.notes[0];

/** The paths of what the schema refuses in one release, empty when it passes. */
function refusedIn(release: unknown): readonly string[] {
  return refusedInList([release]);
}

function refusedInList(releases: readonly unknown[]): readonly string[] {
  const result = releaseListSchema.safeParse(releases);
  return result.success
    ? []
    : result.error.issues.map((issue) => issue.path.join("."));
}

describe("a release note", () => {
  it("is accepted with a kind and one sentence in English and in French", () => {
    expect(refusedIn(RELEASE)).toEqual([]);
  });

  it.each([
    ["French", { en: "Playtest a deck." }, "0.notes.0.text.fr"],
    ["English", { fr: "Testez un deck." }, "0.notes.0.text.en"],
  ])("is refused without its %s sentence", (_language, text, path) => {
    expect(refusedIn({ ...RELEASE, notes: [{ kind: "new", text }] })).toEqual([
      path,
    ]);
  });

  it("is refused when its French sentence is blank", () => {
    const text = { en: "Playtest a deck.", fr: "  " };

    expect(refusedIn({ ...RELEASE, notes: [{ kind: "new", text }] })).toEqual([
      "0.notes.0.text.fr",
    ]);
  });

  it("is refused when a sentence is longer than 200 characters", () => {
    const fits = { en: "a".repeat(200), fr: "Testez un deck." };
    const tooLong = { en: "a".repeat(201), fr: "Testez un deck." };

    expect(
      refusedIn({ ...RELEASE, notes: [{ kind: "new", text: fits }] })
    ).toEqual([]);
    expect(
      refusedIn({ ...RELEASE, notes: [{ kind: "new", text: tooLong }] })
    ).toEqual(["0.notes.0.text.en"]);
  });

  it("is refused under a kind players are not told about", () => {
    expect(
      refusedIn({ ...RELEASE, notes: [{ ...NOTE, kind: "refactored" }] })
    ).toEqual(["0.notes.0.kind"]);
  });

  it("may lead to a page of this site, with a label in both languages", () => {
    const link = {
      href: "/rules/game-changers",
      label: { en: "See", fr: "Voir" },
    };

    expect(refusedIn({ ...RELEASE, notes: [{ ...NOTE, link }] })).toEqual([]);
    expect(
      refusedIn({
        ...RELEASE,
        notes: [{ ...NOTE, link: { ...link, label: { en: "See" } } }],
      })
    ).toEqual(["0.notes.0.link.label.fr"]);
  });

  it.each([
    "https://example.com/decks",
    "//example.com/decks",
    "/\\example.com",
    "javascript:alert(1)",
    "decks",
  ])("is refused when its link leaves this site: %s", (href) => {
    const link = { href, label: { en: "See", fr: "Voir" } };

    expect(refusedIn({ ...RELEASE, notes: [{ ...NOTE, link }] })).toEqual([
      "0.notes.0.link.href",
    ]);
  });
});

describe("a release", () => {
  it.each(["0.2", "v0.2.0", "next"])(
    "is refused under the version %s",
    (version) => {
      expect(refusedIn({ ...RELEASE, version })).toEqual(["0.version"]);
    }
  );

  it.each(["25/12/2026", "2026-13-01"])(
    "is refused with the date %s",
    (releasedOn) => {
      expect(refusedIn({ ...RELEASE, releasedOn })).toEqual(["0.releasedOn"]);
    }
  );

  it("is refused with nothing to tell players", () => {
    expect(refusedIn({ ...RELEASE, notes: [] })).toEqual(["0.notes"]);
  });
});

describe("the list of releases", () => {
  const FIRST = { ...RELEASE, version: "0.1.0", releasedOn: "2026-03-20" };

  it("is accepted newest first, two releases of one day included", () => {
    const sameDay = { ...RELEASE, version: "0.2.1" };

    expect(refusedInList([sameDay, RELEASE, FIRST])).toEqual([]);
  });

  it("is refused when an older release comes before a newer one", () => {
    expect(refusedInList([FIRST, RELEASE])).toEqual(["1.releasedOn"]);
  });

  it("is refused when it names a version twice", () => {
    expect(refusedInList([RELEASE, RELEASE])).toEqual(["1.version"]);
  });
});
