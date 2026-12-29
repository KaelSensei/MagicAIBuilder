import { afterEach, expect, it, vi } from "vitest";
import type { PublicCard, PublicDeck } from "@/lib/deck/public-deck";

const findDeckForViewer = vi.hoisted(() => vi.fn());
vi.mock(import("@/lib/deck/deck-for-viewer"), () => ({ findDeckForViewer }));
vi.mock(import("next/navigation"), async (importOriginal) => ({
  ...(await importOriginal()),
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
}));
vi.mock("next-intl/server", () => import("@/test/server-intl"));
vi.mock("@/lib/auth/config", () => ({ auth: async () => null }));
vi.mock(import("@/components/layout/Header"), () => ({ Header: () => <></> }));
vi.mock(import("@/components/profile/PublicDeckView"), () => ({
  PublicDeckView: () => <></>,
}));

import PublicDeckPage, { generateMetadata } from "./page";
import { deckImageVersion } from "@/lib/seo/deck-image";
import { oembedLink } from "@/lib/seo/oembed";
import {
  alternateLinkTags,
  iconLinkTags,
  linkPreviewTags,
  TEST_ORIGIN,
} from "@/test/link-preview-tags";

const ATRAXA: PublicCard = {
  id: "card-1",
  scryfallId: "scryfall-atraxa",
  name: "Atraxa, Praetors' Voice",
  manaCost: "{G}{W}{U}{B}",
  cmc: 4,
  colorIdentity: ["W", "U", "B", "G"],
  price: null,
  imageUri: "https://cards.example/atraxa.jpg",
  artCropUri: "https://cards.example/atraxa-art.jpg",
  category: "Commander",
  quantity: 1,
  isCommander: true,
  isPartner: false,
  isGameChanger: false,
  zone: "main",
};

const PUBLIC_DECK: PublicDeck = {
  id: "deck-1",
  name: "Superfriends",
  description: null,
  format: "commander",
  targetBracket: 3,
  isAIGenerated: false,
  isOwner: false,
  cards: [ATRAXA],
  seekingFeedback: false,
  feedbackQuestion: null,
  forkedFromDeckId: null,
  forkedFromDeckName: null,
  forkedFromUserName: null,
  createdAt: "2026-03-03T09:00:00.000Z",
  updatedAt: "2026-11-19T12:00:00.000Z",
  user: { id: "user-1", name: null, username: "kael", image: null },
};

/** Every routed locale plus x-default, the same set on every locale's page. */
const DECK_LANGUAGES = {
  en: "/deck/deck-1",
  fr: "/fr/deck/deck-1",
  "x-default": "/deck/deck-1",
};

afterEach(() => {
  findDeckForViewer.mockReset();
  vi.unstubAllEnvs();
});

it("does not label an unavailable public deck as missing in metadata", async () => {
  findDeckForViewer.mockRejectedValue(new Error("PUBLIC_DECK_UNAVAILABLE"));

  const metadata = await generateMetadata({
    params: Promise.resolve({ locale: "en", id: "deck-1" }),
  });

  expect(metadata.title).toBe("Deck unavailable");
});

it("describes a public deck in English, canonical at its unprefixed URL", async () => {
  findDeckForViewer.mockResolvedValue(PUBLIC_DECK);

  const metadata = await generateMetadata({
    params: Promise.resolve({ locale: "en", id: "deck-1" }),
  });

  expect(metadata.title).toBe("Superfriends by kael");
  expect(metadata.description).toBe(
    "Commander: Atraxa, Praetors' Voice · Bracket 3 · Commander"
  );
  expect(metadata.openGraph).toMatchObject({
    title: "Superfriends by kael",
    description:
      "Commander: Atraxa, Praetors' Voice · 1 card · Target bracket 3",
  });
  expect(metadata.alternates).toEqual({
    canonical: "/deck/deck-1",
    languages: DECK_LANGUAGES,
    types: oembedLink("/deck/deck-1"),
  });
});

it("describes a public deck in French under /fr, canonical at its own French URL", async () => {
  findDeckForViewer.mockResolvedValue(PUBLIC_DECK);

  const metadata = await generateMetadata({
    params: Promise.resolve({ locale: "fr", id: "deck-1" }),
  });

  expect(metadata.title).toBe("Superfriends par kael");
  expect(metadata.description).toBe(
    "Commandant : Atraxa, Praetors' Voice · Bracket 3 · Commander"
  );
  expect(metadata.openGraph).toMatchObject({
    title: "Superfriends par kael",
    description:
      "Commandant : Atraxa, Praetors' Voice · 1 carte · Bracket cible 3",
  });
  expect(metadata.alternates).toEqual({
    canonical: "/fr/deck/deck-1",
    languages: DECK_LANGUAGES,
    types: oembedLink("/fr/deck/deck-1"),
  });
});

it("names a missing author and commander in the page's language", async () => {
  findDeckForViewer.mockResolvedValue({
    ...PUBLIC_DECK,
    cards: [],
    user: null,
  });

  const metadata = await generateMetadata({
    params: Promise.resolve({ locale: "fr", id: "deck-1" }),
  });

  expect(metadata.title).toBe("Superfriends par Inconnu");
  expect(metadata.description).toBe(
    "Commandant : Inconnu · Bracket 3 · Commander"
  );
});

// CR 903.3 gives a commander to the Commander variants only, and brackets are a Commander scale.
it.each([
  ["en", "modern", "Modern · 60 cards"],
  ["fr", "pauper", "Pauper · 60 cartes"],
])(
  "describes in %s a public %s deck by its format and card count, on the page and in its previews",
  async (locale, format, description) => {
    findDeckForViewer.mockResolvedValue({
      ...PUBLIC_DECK,
      format,
      cards: [{ ...ATRAXA, isCommander: false, quantity: 60 }],
    });

    const metadata = await generateMetadata({
      params: Promise.resolve({ locale, id: "deck-1" }),
    });

    expect(metadata.description).toBe(description);
    expect(metadata.openGraph?.description).toBe(description);
    expect(metadata.twitter?.description).toBe(description);
  }
);

it.each(["brawl", "oathbreaker"])(
  "still says that a public %s deck has no commander",
  async (format) => {
    findDeckForViewer.mockResolvedValue({ ...PUBLIC_DECK, format, cards: [] });

    const metadata = await generateMetadata({
      params: Promise.resolve({ locale: "en", id: "deck-1" }),
    });

    expect(metadata.openGraph?.description).toBe("No commander · 0 cards");
  }
);

// Brackets are a scale of Commander alone; both formats still name their commander (CR 903.12c).
it.each([
  [
    "en",
    "brawl",
    "Commander: Atraxa, Praetors' Voice · Brawl",
    "Commander: Atraxa, Praetors' Voice · 1 card",
  ],
  [
    "fr",
    "oathbreaker",
    "Commandant : Atraxa, Praetors' Voice · Oathbreaker",
    "Commandant : Atraxa, Praetors' Voice · 1 carte",
  ],
])(
  "says no bracket in %s for a public %s deck, on the page and in its previews",
  async (locale, format, page, preview) => {
    findDeckForViewer.mockResolvedValue({ ...PUBLIC_DECK, format });

    const metadata = await generateMetadata({
      params: Promise.resolve({ locale, id: "deck-1" }),
    });

    expect(metadata.description).toBe(page);
    expect(metadata.openGraph?.description).toBe(preview);
    expect(metadata.twitter?.description).toBe(preview);
  }
);

it("titles a missing or unavailable deck in French under /fr", async () => {
  findDeckForViewer.mockResolvedValueOnce(null);
  const missing = await generateMetadata({
    params: Promise.resolve({ locale: "fr", id: "missing" }),
  });

  findDeckForViewer.mockRejectedValueOnce(new Error("PUBLIC_DECK_UNAVAILABLE"));
  const unavailable = await generateMetadata({
    params: Promise.resolve({ locale: "fr", id: "deck-1" }),
  });

  expect(missing.title).toBe("Deck introuvable");
  expect(unavailable.title).toBe("Deck indisponible");
});

it("passes a temporary deck failure to the retryable route error boundary", async () => {
  findDeckForViewer.mockRejectedValue(new Error("PUBLIC_DECK_UNAVAILABLE"));

  await expect(
    PublicDeckPage({ params: Promise.resolve({ locale: "en", id: "deck-1" }) })
  ).rejects.toThrow("PUBLIC_DECK_UNAVAILABLE");
});

it("keeps a missing deck as not found", async () => {
  findDeckForViewer.mockResolvedValue(null);

  await expect(
    PublicDeckPage({ params: Promise.resolve({ locale: "en", id: "missing" }) })
  ).rejects.toThrow("NOT_FOUND");
});

/** A deck whose author has a display name, as the social image prints it. */
const SOCIAL_DECK = {
  id: "deck-1",
  name: "Atraxa Superfriends",
  description: null,
  format: "commander",
  targetBracket: 3,
  isAIGenerated: false,
  isOwner: false,
  forkedFromDeckId: null,
  cards: [
    {
      id: "c1",
      name: "Atraxa, Praetors' Voice",
      cmc: 4,
      colorIdentity: ["W", "U", "B", "G"],
      imageUri: "https://cards.scryfall.io/normal/atraxa.jpg",
      artCropUri: "https://cards.scryfall.io/art_crop/atraxa.jpg",
      category: "commander",
      quantity: 1,
      isCommander: true,
      isPartner: false,
      isGameChanger: false,
    },
  ],
  user: { id: "u1", name: "Kael", username: "kael", image: null },
};

/** The image URL carries a version of what it prints, so a chat app re-fetches it after an edit. */
const DECK_IMAGE_URL = `/og/deck/deck-1?v=${deckImageVersion(SOCIAL_DECK, null)}`;

it("points Open Graph and Twitter at the deck image built from stored data", async () => {
  findDeckForViewer.mockResolvedValue(SOCIAL_DECK);

  const metadata = await generateMetadata({
    params: Promise.resolve({ locale: "en", id: "deck-1" }),
  });

  // Not the commander's art crop: Scryfall's art crop cuts the artist credit,
  // and a crop alone says nothing about the deck.
  const image = {
    url: DECK_IMAGE_URL,
    width: 1200,
    height: 630,
    alt: "Preview of the deck Atraxa Superfriends by Kael",
  };
  expect(metadata.openGraph?.images).toEqual([image]);
  expect(metadata.twitter).toEqual({
    card: "summary_large_image",
    title: "Atraxa Superfriends by Kael",
    description:
      "Commander: Atraxa, Praetors' Voice · 1 card · Target bracket 3",
    images: [image],
  });
});

it("describes the deck image in the page's language", async () => {
  findDeckForViewer.mockResolvedValue(SOCIAL_DECK);

  const metadata = await generateMetadata({
    params: Promise.resolve({ locale: "fr", id: "deck-1" }),
  });

  expect(metadata.openGraph?.images).toEqual([
    expect.objectContaining({
      alt: "Aperçu du deck Atraxa Superfriends par Kael",
    }),
  ]);
});

/** A 100-card partner deck: Tymna and Thrasios, 98 Islands, bracket 4. */
const PARTNER_DECK: PublicDeck = {
  ...PUBLIC_DECK,
  targetBracket: 4,
  cards: [
    { ...ATRAXA, id: "card-tymna", name: "Tymna the Weaver" },
    {
      ...ATRAXA,
      id: "card-thrasios",
      name: "Thrasios, Triton Hero",
      isPartner: true,
    },
    {
      ...ATRAXA,
      id: "card-island",
      name: "Island",
      category: "Land",
      quantity: 98,
      isCommander: false,
    },
  ],
};

/** I-46 requirement 2.3: the deck's commanders, card count and target bracket. */
it.each([
  {
    locale: "en",
    description:
      "Commanders: Tymna the Weaver and Thrasios, Triton Hero · 100 cards · Target bracket 4",
  },
  {
    locale: "fr",
    description:
      "Commandants : Tymna the Weaver et Thrasios, Triton Hero · 100 cartes · Bracket cible 4",
  },
])(
  "tells a chat app in $locale both partners, the card count and the target bracket",
  async ({ locale, description }) => {
    findDeckForViewer.mockResolvedValue(PARTNER_DECK);

    const tags = await linkPreviewTags(
      await generateMetadata({
        params: Promise.resolve({ locale, id: "deck-1" }),
      })
    );

    expect(tags).toContainEqual(["og:description", description]);
    expect(tags).toContainEqual(["twitter:description", description]);
  }
);

/**
 * The tags a chat app reads, after Next merged the page into the layout (I-46
 * requirement 2.1). Every page must carry the whole set: the merge keeps
 * nothing of the layout's.
 */
it.each([
  {
    locale: "en",
    url: "https://site.example/deck/deck-1",
    title: "Atraxa Superfriends by Kael",
    description:
      "Commander: Atraxa, Praetors' Voice · 1 card · Target bracket 3",
    alt: "Preview of the deck Atraxa Superfriends by Kael",
  },
  {
    locale: "fr",
    url: "https://site.example/fr/deck/deck-1",
    title: "Atraxa Superfriends par Kael",
    description:
      "Commandant : Atraxa, Praetors' Voice · 1 carte · Bracket cible 3",
    alt: "Aperçu du deck Atraxa Superfriends par Kael",
  },
])(
  "serves a chat app every preview tag of a deck page in $locale",
  async ({ locale, url, title, description, alt }) => {
    findDeckForViewer.mockResolvedValue(SOCIAL_DECK);

    const tags = await linkPreviewTags(
      await generateMetadata({
        params: Promise.resolve({ locale, id: "deck-1" }),
      })
    );

    const image = `https://site.example${DECK_IMAGE_URL}`;
    expect(tags).toEqual([
      ["og:title", title],
      ["og:description", description],
      ["og:url", url],
      ["og:site_name", "MagicAIBuilder"],
      ["og:image", image],
      ["og:image:width", "1200"],
      ["og:image:height", "630"],
      ["og:image:alt", alt],
      ["og:type", "website"],
      ["twitter:card", "summary_large_image"],
      ["twitter:title", title],
      ["twitter:description", description],
      ["twitter:image", image],
      ["twitter:image:width", "1200"],
      ["twitter:image:height", "630"],
      ["twitter:image:alt", alt],
    ]);
  }
);

/** The `<link>` tags of the deck's page in one locale, as Next serves them. */
async function deckPageLinks(locale: string) {
  return alternateLinkTags(
    await generateMetadata({
      params: Promise.resolve({ locale, id: "deck-1" }),
    })
  );
}

/**
 * A chat app that reads oEmbed finds the endpoint here (I-46 requirement 2.7).
 * Next replaces a nested metadata object, so the whole set of links is pinned:
 * the oEmbed link must not cost the page its canonical or hreflang links.
 */
it.each([
  {
    locale: "en",
    canonical: "https://site.example/deck/deck-1",
    oembed:
      "https://site.example/oembed?url=https%3A%2F%2Fsite.example%2Fdeck%2Fdeck-1&format=json",
  },
  {
    locale: "fr",
    canonical: "https://site.example/fr/deck/deck-1",
    oembed:
      "https://site.example/oembed?url=https%3A%2F%2Fsite.example%2Ffr%2Fdeck%2Fdeck-1&format=json",
  },
])(
  "links a public deck's oEmbed beside its canonical and hreflang links in $locale",
  async ({ locale, canonical, oembed }) => {
    vi.stubEnv("NEXT_PUBLIC_BASE_URL", TEST_ORIGIN);
    findDeckForViewer.mockResolvedValue(SOCIAL_DECK);

    expect(await deckPageLinks(locale)).toEqual([
      ["canonical", "", canonical],
      ["alternate", "en", "https://site.example/deck/deck-1"],
      ["alternate", "fr", "https://site.example/fr/deck/deck-1"],
      ["alternate", "x-default", "https://site.example/deck/deck-1"],
      ["alternate", "application/json+oembed", oembed],
    ]);
  }
);

it("links the oEmbed of a deck its owner has made public, and none of one they keep private", async () => {
  // Only the owner opens a private deck's page, and `/oembed` answers them 404.
  const ownDeck = { ...SOCIAL_DECK, isOwner: true };
  const linkTypes = async () => (await deckPageLinks("en")).map(([, of]) => of);

  findDeckForViewer.mockResolvedValue({ ...ownDeck, isPublic: true });
  expect(await linkTypes()).toContain("application/json+oembed");

  findDeckForViewer.mockResolvedValue({ ...ownDeck, isPublic: false });
  expect(await linkTypes()).toEqual(["", "en", "fr", "x-default"]);
});

/** The `<link>` tags Next renders from the deck page's `icons`. */
async function deckPageIconLinks(locale: string) {
  return iconLinkTags(
    await generateMetadata({
      params: Promise.resolve({ locale, id: "deck-1" }),
    })
  );
}

const SITE_ICON_LINKS = [
  ["icon", "image/svg+xml", "/favicon.svg"],
  ["icon", "image/png", "/icons/icon-192.png"],
  ["icon", "image/png", "/icons/icon-512.png"],
  ["apple-touch-icon", "", "/icons/apple-touch-icon.png"],
];

/**
 * Discord reads the component embed from a `<link>` in the head (I-46
 * requirement 2.8). Next replaces the layout's `icons`, so the site's icons
 * are pinned beside it.
 */
it("links a public deck's Discord component embed beside the site's icons", async () => {
  vi.stubEnv("NEXT_PUBLIC_BASE_URL", TEST_ORIGIN);
  findDeckForViewer.mockResolvedValue(SOCIAL_DECK);

  expect(await deckPageIconLinks("fr")).toEqual([
    ...SITE_ICON_LINKS,
    [
      "discord:component-embed",
      "application/json",
      "https://site.example/embed/discord/deck/deck-1?locale=fr",
    ],
  ]);
});

it("links the Discord component embed in the page's served language", async () => {
  vi.stubEnv("NEXT_PUBLIC_BASE_URL", TEST_ORIGIN);
  findDeckForViewer.mockResolvedValue(SOCIAL_DECK);

  expect((await deckPageIconLinks("en")).at(-1)).toEqual([
    "discord:component-embed",
    "application/json",
    "https://site.example/embed/discord/deck/deck-1?locale=en",
  ]);
});

it("links no Discord component embed for a deck its owner keeps private", async () => {
  vi.stubEnv("NEXT_PUBLIC_BASE_URL", TEST_ORIGIN);
  findDeckForViewer.mockResolvedValue({
    ...SOCIAL_DECK,
    isOwner: true,
    isPublic: false,
  });

  expect(await deckPageIconLinks("en")).toEqual(SITE_ICON_LINKS);
});

it("cuts a long deck name in the preview title and keeps its author", async () => {
  findDeckForViewer.mockResolvedValue({
    ...SOCIAL_DECK,
    name: "a".repeat(100),
  });

  const metadata = await generateMetadata({
    params: Promise.resolve({ locale: "fr", id: "deck-1" }),
  });

  // 70 bytes, less " par Kael" (9) and "…" (3).
  expect(metadata.openGraph?.title).toBe(`${"a".repeat(58)}… par Kael`);
  expect(metadata.title).toBe(`${"a".repeat(100)} par Kael`);
});

it("credits an author whose name is only spaces by their username, as the deck image does", async () => {
  findDeckForViewer.mockResolvedValue({
    ...SOCIAL_DECK,
    user: { ...SOCIAL_DECK.user, name: "   " },
  });

  const metadata = await generateMetadata({
    params: Promise.resolve({ locale: "en", id: "deck-1" }),
  });

  expect(metadata.openGraph?.title).toBe(`${SOCIAL_DECK.name} by kael`);
});

it("serves the site's own preview for a deck the viewer cannot see, as for an unknown one", async () => {
  // `findDeckForViewer` answers null for a private deck and for a missing one.
  findDeckForViewer.mockResolvedValue(null);

  const metadata = await generateMetadata({
    params: Promise.resolve({ locale: "en", id: "private-deck" }),
  });

  expect(metadata).toEqual({ title: "Deck not found" });
  expect(await linkPreviewTags(metadata)).toEqual(await linkPreviewTags({}));
});

it("sets no deck image for a deck the viewer cannot see", async () => {
  findDeckForViewer.mockResolvedValue(null);

  const metadata = await generateMetadata({
    params: Promise.resolve({ locale: "en", id: "private-deck" }),
  });

  expect(metadata.openGraph).toBeUndefined();
  expect(metadata.twitter).toBeUndefined();
});
