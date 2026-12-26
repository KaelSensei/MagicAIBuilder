import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { LocalizedRelease } from "./release-note";
import {
  releaseFeed,
  releaseFeedPath,
  type ReleaseFeedWords,
} from "./release-feed";

const ATOM = "http://www.w3.org/2005/Atom";

const WORDS: ReleaseFeedWords = {
  title: "Nouveautés",
  subtitle: "Ce que chaque version a apporté",
  version: (version) => `Version ${version}`,
  kind: { new: "Nouveau", improved: "Mieux", fixed: "Corrigé" },
};

const RELEASES: readonly LocalizedRelease[] = [
  {
    version: "0.2.0",
    releasedOn: "2026-12-25",
    notes: [
      {
        kind: "new",
        text: "Importez votre collection.",
        link: { href: "/collection", label: "Ouvrir ma collection" },
      },
      { kind: "fixed", text: "Annuler rétablit les exemplaires." },
    ],
  },
  {
    version: "0.1.0",
    releasedOn: "2026-03-20",
    notes: [{ kind: "new", text: "Construisez un deck." }],
  },
];

/** The feed as a reader parses it; malformed XML fails the test. */
function parsed(xml: string): Document {
  const feed = new DOMParser().parseFromString(xml, "application/xml");
  expect(feed.querySelector("parsererror")).toBeNull();
  return feed;
}

/** The text of a direct child, or null: `title` also names a child of each entry. */
function childText(parent: Element, name: string): string | null {
  const child = [...parent.children].find(
    (element) => element.namespaceURI === ATOM && element.localName === name
  );
  return child?.textContent ?? null;
}

function linksOf(
  parent: Element
): readonly (readonly [string | null, string | null])[] {
  return [...parent.children]
    .filter((element) => element.localName === "link")
    .map(
      (link) => [link.getAttribute("rel"), link.getAttribute("href")] as const
    );
}

beforeEach(() => vi.stubEnv("NEXT_PUBLIC_BASE_URL", "https://site.test"));
afterEach(() => vi.unstubAllEnvs());

describe("the release feed", () => {
  it("names itself, its language, its page and its last release, as Atom requires", () => {
    const feed = parsed(releaseFeed(RELEASES, "fr", WORDS)).documentElement;

    expect(feed.namespaceURI).toBe(ATOM);
    expect(feed.localName).toBe("feed");
    expect(feed.getAttribute("xml:lang")).toBe("fr");
    expect(childText(feed, "id")).toBe("https://site.test/fr/whats-new");
    expect(childText(feed, "title")).toBe("Nouveautés");
    expect(childText(feed, "subtitle")).toBe("Ce que chaque version a apporté");
    expect(childText(feed, "updated")).toBe("2026-12-25T00:00:00Z");
    expect(childText(feed, "author")?.trim()).toBe("MagicAIBuilder");
    expect(linksOf(feed)).toEqual([
      ["self", "https://site.test/whats-new/feed.xml?locale=fr"],
      ["alternate", "https://site.test/fr/whats-new"],
    ]);
  });

  it("holds one entry per release, newest first, each with its date and its own address", () => {
    const entries = [
      ...parsed(releaseFeed(RELEASES, "fr", WORDS)).querySelectorAll("entry"),
    ];

    expect(
      entries.map((entry) => ({
        id: childText(entry, "id"),
        title: childText(entry, "title"),
        published: childText(entry, "published"),
        updated: childText(entry, "updated"),
        links: linksOf(entry),
      }))
    ).toEqual([
      {
        id: "https://site.test/fr/whats-new#v0.2.0",
        title: "Version 0.2.0",
        published: "2026-12-25T00:00:00Z",
        updated: "2026-12-25T00:00:00Z",
        links: [["alternate", "https://site.test/fr/whats-new#v0.2.0"]],
      },
      {
        id: "https://site.test/fr/whats-new#v0.1.0",
        title: "Version 0.1.0",
        published: "2026-03-20T00:00:00Z",
        updated: "2026-03-20T00:00:00Z",
        links: [["alternate", "https://site.test/fr/whats-new#v0.1.0"]],
      },
    ]);
  });

  it("lists a release's notes with their kind, and their page in the feed's language", () => {
    const content = parsed(releaseFeed(RELEASES, "fr", WORDS)).querySelector(
      "content"
    );

    expect(content?.getAttribute("type")).toBe("html");
    expect(content?.textContent).toBe(
      "<ul>" +
        "<li><strong>Nouveau</strong> Importez votre collection. " +
        '<a href="https://site.test/fr/collection">Ouvrir ma collection</a></li>' +
        "<li><strong>Corrigé</strong> Annuler rétablit les exemplaires.</li>" +
        "</ul>"
    );
  });

  it("writes the English page at the root", () => {
    const feed = parsed(releaseFeed(RELEASES, "en", WORDS)).documentElement;

    expect(childText(feed, "id")).toBe("https://site.test/whats-new");
    expect(linksOf(feed)[0]).toEqual([
      "self",
      "https://site.test/whats-new/feed.xml?locale=en",
    ]);
  });

  it("stays a valid feed, with a date, before any release", () => {
    const feed = parsed(releaseFeed([], "en", WORDS)).documentElement;

    expect(childText(feed, "updated")).toBe("1970-01-01T00:00:00Z");
    expect(feed.querySelectorAll("entry")).toHaveLength(0);
  });

  it("shows markup in a text as typed, never as markup", () => {
    const hostile = `<script>alert("x")</script> & 'co' ]]>`;
    const release: LocalizedRelease = {
      version: "0.2.0",
      releasedOn: "2026-12-25",
      notes: [
        {
          kind: "new",
          text: hostile,
          link: { href: "/decks", label: hostile },
        },
      ],
    };
    const feed = parsed(
      releaseFeed([release], "en", {
        ...WORDS,
        title: hostile,
        subtitle: hostile,
      })
    );
    const shown = new DOMParser().parseFromString(
      feed.querySelector("content")?.textContent ?? "",
      "text/html"
    );

    expect(childText(feed.documentElement, "title")).toBe(hostile);
    expect(childText(feed.documentElement, "subtitle")).toBe(hostile);
    expect(shown.querySelector("script")).toBeNull();
    expect(shown.querySelector("li")?.textContent).toBe(
      `Nouveau ${hostile} ${hostile}`
    );
  });
});

describe("the address of a feed", () => {
  it("names its language", () => {
    expect(releaseFeedPath("fr")).toBe("/whats-new/feed.xml?locale=fr");
    expect(releaseFeedPath("en")).toBe("/whats-new/feed.xml?locale=en");
  });
});
