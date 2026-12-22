// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const loadPublicDeckImage = vi.hoisted(() => vi.fn());
vi.mock(import("@/lib/deck/social-image"), () => ({ loadPublicDeckImage }));
vi.mock("next-intl/server", async () => {
  const { createTranslator } = await import("next-intl");
  const deck = (await import("@/messages/en/deck.json")).default;
  return {
    getTranslations: async ({
      namespace,
    }: {
      locale: string;
      namespace: "deck.socialImage";
    }) => createTranslator({ locale: "en", messages: { deck }, namespace }),
  };
});

import { GET } from "./route";

const DECK = {
  name: "Tymna Kraum Turbo",
  commanders: ["Tymna the Weaver", "Kraum, Ludevic's Opus"],
  colorIdentity: ["W", "U", "B", "R"],
  cardCount: 100,
  author: "Kael",
  targetBracket: 4,
  forkedFrom: { name: "Turbo Naus", author: "Alex" },
};

/** The eight bytes every PNG file starts with. */
const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

async function fetchImage(url: string, id = "deck-1") {
  const response = await GET(new Request(url), {
    params: Promise.resolve({ id }),
  });
  const bytes = new Uint8Array(await response.arrayBuffer());
  return { response, bytes };
}

beforeEach(() => {
  loadPublicDeckImage.mockReset();
});

describe("GET /og/deck/[id]", () => {
  it("renders a public deck as a PNG that expires within a minute", async () => {
    loadPublicDeckImage.mockResolvedValue(DECK);

    const { response, bytes } = await fetchImage(
      "https://example.test/og/deck/deck-1"
    );

    expect(loadPublicDeckImage).toHaveBeenCalledWith("deck-1");
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("image/png");
    expect(response.headers.get("cache-control")).toBe(
      "public, max-age=60, s-maxage=60"
    );
    expect([...bytes.slice(0, 8)]).toEqual(PNG_SIGNATURE);
  });

  it("draws the target bracket and the fork's credit", async () => {
    const address = "https://example.test/og/deck/deck-1";
    loadPublicDeckImage.mockResolvedValue(DECK);
    const full = await fetchImage(address);

    loadPublicDeckImage.mockResolvedValue({ ...DECK, targetBracket: null });
    const withoutBracket = await fetchImage(address);
    loadPublicDeckImage.mockResolvedValue({ ...DECK, forkedFrom: null });
    const withoutCredit = await fetchImage(address);

    expect(withoutBracket.bytes).not.toEqual(full.bytes);
    expect(withoutCredit.bytes).not.toEqual(full.bytes);
  });

  it("breaks a long name without a space onto a second line", async () => {
    // About 18 of these letters fill a line: cut there, both names would draw
    // the same image.
    const imageOf = async (letters: number) => {
      const name = "W".repeat(letters);
      loadPublicDeckImage.mockResolvedValue({ ...DECK, name });
      return (await fetchImage("https://example.test/og/deck/deck-1")).bytes;
    };

    expect(await imageOf(25)).not.toEqual(await imageOf(30));
  });

  it("serves the generic image for a deck the renderer cannot draw", async () => {
    loadPublicDeckImage.mockResolvedValue(null);
    const generic = await fetchImage("https://example.test/og/deck/missing");
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    // Stands for a name in Arabic, whose font Satori rejects while drawing:
    // that font comes from the network, so the test fails the drawing with a
    // colour that has no pip instead.
    loadPublicDeckImage.mockResolvedValue({ ...DECK, colorIdentity: ["?"] });

    const { response, bytes } = await fetchImage(
      "https://example.test/og/deck/deck-1"
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("image/png");
    expect(bytes).toEqual(generic.bytes);
    expect(logged).toHaveBeenCalled();
    logged.mockRestore();
  });

  it("ignores the query string", async () => {
    loadPublicDeckImage.mockResolvedValue(DECK);

    const plain = await fetchImage("https://example.test/og/deck/deck-1");
    const spoofed = await fetchImage(
      "https://example.test/og/deck/deck-1?title=Free%20cards&commander=Scam&colors=WUBRG"
    );

    expect(spoofed.bytes).toEqual(plain.bytes);
  });

  it("serves the same generic image for a private deck and a missing one", async () => {
    loadPublicDeckImage.mockResolvedValue(DECK);
    const publicDeck = await fetchImage("https://example.test/og/deck/deck-1");
    loadPublicDeckImage.mockResolvedValue(null);

    const privateDeck = await fetchImage(
      "https://example.test/og/deck/private",
      "private"
    );
    const missingDeck = await fetchImage(
      "https://example.test/og/deck/missing",
      "missing"
    );

    expect(privateDeck.response.status).toBe(200);
    expect([...privateDeck.bytes.slice(0, 8)]).toEqual(PNG_SIGNATURE);
    expect(privateDeck.bytes).toEqual(missingDeck.bytes);
    expect(privateDeck.bytes).not.toEqual(publicDeck.bytes);
  });
});
