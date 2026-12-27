// @vitest-environment node
import { afterEach, expect, it, vi } from "vitest";
import { createTranslator, type Messages } from "next-intl";
import { testMessages } from "@/test/intl-catalogs";
import {
  DISCORD_EMBED_DECK_SELECT,
  discordEmbedLocale,
  discordEmbedResponse,
  type DiscordEmbedDeckRow,
} from "./discord-embed-response";

const messages: Messages = testMessages("en");
const t = createTranslator({
  locale: "en",
  messages,
  namespace: "metadata.deck",
});

const ROW: DiscordEmbedDeckRow = {
  id: "deck-1",
  name: "Superfriends",
  format: "commander",
  targetBracket: 3,
  updatedAt: new Date("2026-12-01T10:00:00.000Z"),
  user: { name: "Kael", username: "kael" },
  cards: [
    {
      name: "Atraxa, Praetors' Voice",
      quantity: 1,
      isCommander: true,
      isPartner: false,
      category: "Commander",
      imageUri: "https://cards.scryfall.io/normal/atraxa.jpg",
      zone: "main",
    },
  ],
};

afterEach(() => {
  vi.unstubAllEnvs();
});

it("answers a public deck's component embed as JSON a chat app may keep a minute", async () => {
  vi.stubEnv("NEXT_PUBLIC_BASE_URL", "https://site.example");

  const response = discordEmbedResponse(ROW, t, "en");
  const body = await response.json();

  expect(response.status).toBe(200);
  expect(response.headers.get("Content-Type")).toBe("application/json");
  expect(response.headers.get("Cache-Control")).toBe(
    "public, max-age=60, s-maxage=60"
  );
  expect(body.component.type).toBe(17);
  expect(body.component.components[0].components[0].content).toBe(
    "## Superfriends\nby Kael"
  );
  expect(body.component.components[2].components[0].url).toBe(
    "https://site.example/deck/deck-1"
  );
});

it("credits a deck with no owner to the unknown author", async () => {
  const body = await discordEmbedResponse(
    { ...ROW, user: null },
    t,
    "en"
  ).json();

  expect(body.component.components[0].components[0].content).toBe(
    "## Superfriends\nby Unknown"
  );
});

it("answers a private, missing or unknown deck with one 404", async () => {
  const response = discordEmbedResponse(null, t, "en");

  expect(response.status).toBe(404);
  expect(response.headers.get("Cache-Control")).toBe(
    "public, max-age=60, s-maxage=60"
  );
  expect(await response.text()).toBe('{"error":"Not found"}');
});

it("answers in French and links the French deck page when asked in French", async () => {
  vi.stubEnv("NEXT_PUBLIC_BASE_URL", "https://site.example");
  const locale = discordEmbedLocale(
    new URL("https://site.example/embed/discord/deck/deck-1?locale=fr")
  );
  const frMessages: Messages = testMessages(locale);
  const tFr = createTranslator({
    locale,
    messages: frMessages,
    namespace: "metadata.deck",
  });

  const body = await discordEmbedResponse(ROW, tFr, locale).json();

  expect(locale).toBe("fr");
  expect(body.component.components[0].components[0].content).toBe(
    "## Superfriends\npar Kael"
  );
  expect(body.component.components[2].components[0].url).toBe(
    "https://site.example/fr/deck/deck-1"
  );
});

it.each([
  ["an unknown locale", "?locale=xx"],
  ["a dormant locale", "?locale=de"],
  ["a malformed locale", "?locale=%3Cscript%3E"],
  ["two locales", "?locale=&locale=fr"],
  ["no locale", ""],
])("falls back to the default locale for %s", (_case, query) => {
  expect(
    discordEmbedLocale(
      new URL(`https://site.example/embed/discord/deck/deck-1${query}`)
    )
  ).toBe("en");
});

it("answers the same 404 whatever the locale", async () => {
  const en = discordEmbedResponse(null, t, "en");
  const fr = discordEmbedResponse(null, t, "fr");

  expect(fr.status).toBe(en.status);
  expect([...fr.headers]).toEqual([...en.headers]);
  expect(await fr.text()).toBe(await en.text());
});

it("reads only the columns the embed prints", () => {
  expect(DISCORD_EMBED_DECK_SELECT).toEqual({
    id: true,
    name: true,
    format: true,
    targetBracket: true,
    updatedAt: true,
    user: {
      select: { name: true, username: true, moderationState: true },
    },
    cards: {
      select: {
        name: true,
        quantity: true,
        isCommander: true,
        isPartner: true,
        category: true,
        imageUri: true,
        zone: true,
      },
    },
  });
});
