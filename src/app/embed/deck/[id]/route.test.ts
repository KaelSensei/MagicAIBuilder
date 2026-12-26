/**
 * The deck another site shows in a frame (I-36 slice 3), as a reader's browser
 * receives it: what the page says, what it never says, and that it cannot
 * follow anyone.
 *
 * Sociable: the real route, projection, catalogs and page. The database is a
 * stub that answers `deck.findUnique` by its `where`, as Postgres would.
 * The framing headers are Next.js's to add: `src/lib/security-headers.test.ts`.
 */
import { gzipSync } from "node:zlib";
import { beforeEach, describe, expect, it, vi } from "vitest";
import frDeck from "@/messages/fr/deck.json";
import { siteUrl } from "@/lib/seo/alternates";
import { logger } from "@/lib/logger";
import { staticGraphOf } from "@/test/first-load-graph";
import { getTranslations } from "@/test/server-intl";

const { mockFindDeck, mockGetTranslations } = vi.hoisted(() => ({
  mockFindDeck: vi.fn(),
  mockGetTranslations: vi.fn(),
}));
vi.mock(import("next-intl/server"), () => ({
  getTranslations: mockGetTranslations,
}));
vi.mock(import("@/lib/db/prisma"), async (importOriginal) => {
  const { stubPrisma } = await import("@/test/prisma-stub");
  return stubPrisma(await importOriginal(), {
    deck: { findUnique: mockFindDeck },
  });
});

import { GET } from "./route";

interface Row {
  readonly name: string;
  readonly category: string;
  readonly quantity: number;
  readonly zone: string;
  readonly isCommander: boolean;
  readonly isPartner: boolean;
}

function aRow(name: string, overrides: Partial<Row> = {}) {
  return {
    id: name,
    scryfallId: `printing-of-${name}`,
    name,
    category: "artifact",
    quantity: 1,
    zone: "main",
    isCommander: false,
    isPartner: false,
    isGameChanger: false,
    manaCost: "",
    cmc: 0,
    price: 12.5,
    imageUri: "https://cards.scryfall.io/normal/front/a.jpg",
    notes: "a private note",
    ...overrides,
  };
}

const ATRAXA = aRow("Atraxa, Praetors' Voice", {
  category: "commander",
  isCommander: true,
});

const DECK = {
  id: "deck-1",
  userId: "owner-1",
  isPublic: true,
  shareEnabled: false,
  shareToken: "secret-token",
  folderId: "secret-folder",
  budget: 4321,
  manualBracket: 5,
  name: "Superfriends",
  description: "The primer of the deck",
  format: "commander",
  targetBracket: 3,
  isAIGenerated: false,
  createdAt: new Date("2026-03-03T09:00:00.000Z"),
  updatedAt: new Date("2026-11-19T12:00:00.000Z"),
  user: { id: "owner-1", name: "Kael Sensei", username: "kael", image: null },
  cards: [
    aRow("Sol Ring"),
    aRow("Forest", { category: "land", quantity: 12 }),
    aRow("Arcane Signet"),
    ATRAXA,
  ],
};

/** The decks the database holds. */
let stored: readonly (typeof DECK)[] = [];

interface DeckQuery {
  readonly where: { readonly id: string; readonly isPublic?: boolean };
}

beforeEach(() => {
  stored = [DECK];
  mockGetTranslations.mockImplementation(getTranslations);
  mockFindDeck.mockImplementation(({ where }: DeckQuery) =>
    Promise.resolve(
      stored.find(
        (deck) =>
          deck.id === where.id &&
          (where.isPublic === undefined || deck.isPublic === where.isPublic)
      ) ?? null
    )
  );
});

/** Asks for an embed as a frame does, with a signed-in reader's cookies on it. */
function requestEmbed(id = "deck-1", query = ""): Promise<Response> {
  return Promise.resolve(
    GET(
      new Request(
        `https://site.example/embed/deck/${encodeURIComponent(id)}${query}`,
        { headers: { cookie: "authjs.session-token=owner-1; NEXT_LOCALE=fr" } }
      ),
      { params: Promise.resolve({ id }) }
    )
  );
}

/** The page as a browser reads it. */
function pageOf(markup: string): Document {
  return new DOMParser().parseFromString(markup, "text/html");
}

async function openEmbed(id?: string, query?: string): Promise<Document> {
  const response = await requestEmbed(id, query);
  return pageOf(await response.text());
}

function textsOf(root: ParentNode, selector: string): readonly string[] {
  return [...root.querySelectorAll(selector)].map((element) =>
    (element.textContent ?? "").replace(/\s+/g, " ").trim()
  );
}

describe("GET /embed/deck/[id]", () => {
  it("lists a public deck: its name, its facts, the commander, then each category with its cards", async () => {
    const response = await requestEmbed();
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe(
      "text/html; charset=utf-8"
    );

    const page = await openEmbed();
    expect(textsOf(page, "h1")).toEqual(["Superfriends"]);
    expect(textsOf(page, "header p")).toEqual([
      "by Kael Sensei · Commander · 15 cards",
    ]);
    expect(textsOf(page, "h2")).toEqual([
      "Commander 1",
      "Artifacts 2",
      "Lands 12",
    ]);
    expect(textsOf(page, "li")).toEqual([
      "1 Atraxa, Praetors' Voice",
      "1 Arcane Signet",
      "1 Sol Ring",
      "12 Forest",
    ]);
  });

  it("puts the partner and the companion apart, counts the main deck only, and keeps an author's own category", async () => {
    stored = [
      {
        ...DECK,
        cards: [
          aRow("Kraum, Ludevic's Opus", { isPartner: true, quantity: 3 }),
          ATRAXA,
          aRow("Lurrus of the Dream-Den", { category: "companion" }),
          aRow("Rhystic Study", { category: "Taxes & tolls" }),
          aRow("Duress", { zone: "sideboard" }),
          aRow("Opt", { zone: "maybeboard" }),
        ],
      },
    ];

    const page = await openEmbed();

    expect(textsOf(page, "h2")).toEqual([
      "Commander 2",
      "Companion 1",
      "Taxes & tolls 1",
    ]);
    expect(textsOf(page, "li")).toEqual([
      "1 Atraxa, Praetors' Voice",
      "1 Kraum, Ludevic's Opus",
      "1 Lurrus of the Dream-Den",
      "1 Rhystic Study",
    ]);
    expect(textsOf(page, "header p")).toEqual([
      "by Kael Sensei · Commander · 3 cards",
    ]);
  });

  it("says a deck was generated by AI, and leaves out an author without a name", async () => {
    stored = [
      {
        ...DECK,
        isAIGenerated: true,
        format: "a-format-of-tomorrow",
        user: { ...DECK.user, name: " ", username: "" },
      },
    ];

    expect(textsOf(await openEmbed(), "header p")).toEqual([
      "a-format-of-tomorrow · 15 cards · AI generated",
    ]);
  });

  it("says that a deck without a card is empty", async () => {
    stored = [{ ...DECK, cards: [] }];

    const page = await openEmbed();

    expect(textsOf(page, "main")).toEqual(["This deck has no cards yet."]);
    expect(textsOf(page, "header p")).toEqual([
      "by Kael Sensei · Commander · 0 cards",
    ]);
  });

  it("speaks the language its address names, and links to the deck's page in it", async () => {
    const page = await openEmbed("deck-1", "?lang=fr");

    expect(page.documentElement.lang).toBe("fr");
    expect(textsOf(page, "header p")).toEqual([
      "par Kael Sensei · Commander · 15 cartes",
    ]);
    expect(textsOf(page, "h2")).toEqual([
      "Commandant 1",
      "Artefacts 2",
      "Terrains 12",
    ]);
    const link = page.querySelector("footer a");
    expect(link?.getAttribute("href")).toBe(`${siteUrl()}/fr/deck/deck-1`);
    expect(textsOf(page, "footer a")).toEqual([
      "Voir sur MagicAIBuilder (nouvel onglet)",
    ]);
  });

  it("opens the deck's page in a new tab and names it as the canonical address, hidden from search engines itself", async () => {
    const response = await requestEmbed();
    const page = await openEmbed();
    const address = `${siteUrl()}/deck/deck-1`;

    expect(
      page.querySelector('link[rel="canonical"]')?.getAttribute("href")
    ).toBe(address);
    const link = page.querySelector("footer a");
    expect(link?.getAttribute("href")).toBe(address);
    expect(link?.getAttribute("target")).toBe("_blank");
    expect(link?.getAttribute("rel")).toBe("noopener");
    expect(page.title).toBe("Superfriends");
    expect(response.headers.get("X-Robots-Tag")).toBe("noindex");
    expect(
      page.querySelector('meta[name="robots"]')?.getAttribute("content")
    ).toBe("noindex");
  });

  it.each([
    ["?theme=light", "light"],
    ["?theme=dark", "dark"],
    ["?theme=auto", undefined],
    ["", undefined],
    ["?theme=%22%3E%3Cscript%3E", undefined],
  ])("paints the theme of %s", async (query, theme) => {
    const page = await openEmbed("deck-1", query);

    expect(page.documentElement.dataset.theme).toBe(theme);
  });

  it("answers in English for a language the site does not serve, and never repeats the address", async () => {
    const response = await requestEmbed("deck-1", "?lang=xx-crafted");
    const text = await response.text();

    expect(text).toContain('<html lang="en">');
    expect(text).not.toContain("xx-crafted");
  });

  it("declares its encoding, and fits the width of the frame it is given", async () => {
    const page = await openEmbed();

    expect(page.querySelector("meta[charset]")?.getAttribute("charset")).toBe(
      "utf-8"
    );
    expect(
      page.querySelector('meta[name="viewport"]')?.getAttribute("content")
    ).toBe("width=device-width,initial-scale=1");
  });

  it("prints a player's text as text, wherever it stands", async () => {
    const attack = `"><img src=x onerror=alert(1)></title></style><script>alert('1')</script>&amp;`;
    stored = [
      {
        ...DECK,
        name: attack,
        format: attack,
        user: { ...DECK.user, name: attack },
        cards: [aRow(attack, { category: attack })],
      },
    ];

    const page = await openEmbed();

    expect(page.querySelectorAll("script, img")).toHaveLength(0);
    expect(page.title).toBe(attack);
    expect(textsOf(page, "h1")).toEqual([attack]);
    expect(textsOf(page, "header p")).toEqual([
      `by ${attack} · ${attack} · 1 card`,
    ]);
    expect(textsOf(page, "h2")).toEqual([`${attack} 1`]);
    expect(textsOf(page, "li")).toEqual([`1 ${attack}`]);
  });

  it("shows nothing the owner keeps to themselves", async () => {
    const text = await (await requestEmbed()).text();

    for (const secret of [
      "a private note",
      "secret-token",
      "secret-folder",
      "4321",
      "owner-1",
      "12.5",
      "The primer of the deck",
    ]) {
      expect(text).not.toContain(secret);
    }
  });

  it("weighs at most 30 KB compressed with 100 different cards", async () => {
    stored = [
      {
        ...DECK,
        cards: Array.from({ length: 100 }, (_, index) =>
          aRow(`Card ${index} ${Math.sin(index)}`)
        ),
      },
    ];

    const response = await requestEmbed();

    // I-36 requirement 2.7.
    expect(gzipSync(await response.text()).byteLength).toBeLessThan(30_000);
  });
});

describe("a deck a stranger may not read", () => {
  const PRIVATE = { ...DECK, id: "private", isPublic: false };
  const LINK_ONLY = {
    ...DECK,
    id: "link-only",
    isPublic: false,
    shareEnabled: true,
  };

  async function answerFor(id: string, query = "") {
    const response = await requestEmbed(id, query);
    return {
      status: response.status,
      headers: [...response.headers],
      body: await response.text(),
    };
  }

  it("gets one answer whether it is private, shared by link, missing or malformed", async () => {
    stored = [DECK, PRIVATE, LINK_ONLY];
    const missing = await answerFor("missing");

    expect(await answerFor("private")).toEqual(missing);
    expect(await answerFor("link-only")).toEqual(missing);
    expect(await answerFor("x".repeat(51))).toEqual(missing);
    expect(await answerFor("")).toEqual(missing);
    expect(missing.status).toBe(404);
  });

  it("does not ask the database for an address no deck can have", async () => {
    mockFindDeck.mockClear();

    await requestEmbed("x".repeat(51));
    await requestEmbed("");

    expect(mockFindDeck).not.toHaveBeenCalled();
  });

  it("asks the database for the longest address a deck can have", async () => {
    mockFindDeck.mockClear();

    await requestEmbed("x".repeat(50));

    expect(mockFindDeck).toHaveBeenCalledOnce();
  });

  it("is replaced by a neutral page that names no deck and leads to the site", async () => {
    stored = [PRIVATE];

    const page = await openEmbed("private", "?lang=fr&theme=light");

    expect(textsOf(page, "h1")).toEqual(["Ce deck n’est pas disponible"]);
    expect(textsOf(page, "main p")).toEqual([
      "Il a peut-être été supprimé, ou son auteur ne le partage plus.",
    ]);
    expect(page.title).toBe("Ce deck n’est pas disponible");
    expect(page.documentElement.dataset.theme).toBe("light");
    expect(page.querySelector('link[rel="canonical"]')).toBeNull();
    expect(page.querySelector("footer a")?.getAttribute("href")).toBe(
      `${siteUrl()}/fr`
    );
    const link = page.querySelector("footer")?.textContent;
    expect(link).toContain(frDeck.embed.page.visitSite);
    expect(link).toContain(frDeck.embed.page.newTab);
  });

  it("stops showing within a minute, as its image does", async () => {
    const shown = await requestEmbed();
    stored = [];
    const hidden = await requestEmbed();

    expect(shown.headers.get("Cache-Control")).toBe(
      "public, max-age=60, s-maxage=60"
    );
    expect(hidden.headers.get("Cache-Control")).toBe(
      "public, max-age=60, s-maxage=60"
    );
  });
});

describe("a deck the database cannot give", () => {
  it("says so in the embed's language, is not cached, and reports the failure", async () => {
    const report = vi.spyOn(logger, "error").mockImplementation(() => {});
    const failure = new Error("connection refused");
    mockFindDeck.mockRejectedValue(failure);

    const response = await requestEmbed("deck-1", "?lang=fr");
    const text = await response.text();

    expect(response.status).toBe(503);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(text).toContain("Ce deck ne peut pas être affiché pour le moment");
    expect(text).toContain("Rechargez la page dans quelques minutes.");
    expect(text).not.toContain("connection refused");
    expect(report).toHaveBeenCalledWith(
      "Could not show a deck embed",
      "GET /embed/deck",
      failure
    );
    report.mockRestore();
  });
});

describe("the embed follows nobody (I-36 requirement 1.2)", () => {
  it("sets no cookie, and answers a signed-in reader as it answers anyone", async () => {
    const signedIn = await requestEmbed();
    const anonymous = await GET(
      new Request("https://site.example/embed/deck/deck-1"),
      { params: Promise.resolve({ id: "deck-1" }) }
    );

    expect(signedIn.headers.has("Set-Cookie")).toBe(false);
    expect(await signedIn.text()).toBe(await anonymous.text());
  });

  it("holds no script, no image, no frame and no request to any address", async () => {
    const response = await requestEmbed();
    const text = await response.text();
    const page = pageOf(text);

    expect(
      page.querySelectorAll(
        "script, img, picture, video, audio, iframe, object, embed, form, base, [src], [srcset], [ping], meta[http-equiv]"
      )
    ).toHaveLength(0);
    // A canonical address is a name: the browser does not fetch it.
    expect([...page.querySelectorAll("link")].map((link) => link.rel)).toEqual([
      "canonical",
    ]);
    expect(page.querySelector("style")?.textContent).not.toMatch(
      /url\(|@import|@font-face/
    );
    expect(
      [...page.querySelectorAll("*")].flatMap((element) =>
        element.getAttributeNames().filter((name) => name.startsWith("on"))
      )
    ).toEqual([]);
  });

  it("is built without the session, the measurements, or any page of the site", () => {
    const code = [...staticGraphOf("src/app/embed/deck/[id]/route.ts").keys()];

    expect(code).toContain("src/lib/embed/embed-page.ts");
    expect(
      code.filter((file) =>
        /^src\/(lib\/auth|components|hooks|app\/\[locale\]|instrumentation)/.test(
          file
        )
      )
    ).toEqual([]);
  });
});
