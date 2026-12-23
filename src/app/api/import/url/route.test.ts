import { afterEach, describe, expect, it, vi } from "vitest";
import { BOT_CHALLENGE_MESSAGE } from "@/lib/http";
import { MOXFIELD_REFUSED_MESSAGE } from "@/lib/import/moxfield-refusal";
import { logger } from "@/lib/logger";
import { POST } from "./route";

let client = 0;

/**
 * Builds an import request from a fresh client so the per-IP rate limit
 * never carries over between tests.
 *
 * @param url - deck URL to import
 * @returns a POST request for the route
 */
function importRequest(url: string): Request {
  client += 1;
  return new Request("http://localhost/api/import/url", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-real-ip": `198.51.100.${client}` },
    body: JSON.stringify({ url }),
  });
}

/** @returns the Cloudflare block page Moxfield served the app on 2026-11-09 */
function cloudflareBlockPage(): Response {
  return new Response("<!DOCTYPE html><title>Attention Required! | Cloudflare</title>", {
    status: 403,
    headers: { "content-type": "text/html; charset=UTF-8" },
  });
}

describe("POST /api/import/url when Moxfield refuses", () => {
  afterEach(() => vi.restoreAllMocks());

  it("tells the client it was a refusal, with the paste-import way out", async () => {
    vi.spyOn(logger, "error").mockImplementation(() => undefined);
    vi.spyOn(logger, "warn").mockImplementation(() => undefined);
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(cloudflareBlockPage());

    const response = await POST(importRequest("https://moxfield.com/decks/abc123"));

    expect(response.status).toBe(422);
    expect(await response.json()).toEqual({
      error: MOXFIELD_REFUSED_MESSAGE,
      code: "moxfield_refused",
    });
  });

  it("logs the refusal as a warning, not as a server error", async () => {
    const error = vi.spyOn(logger, "error").mockImplementation(() => undefined);
    const warn = vi.spyOn(logger, "warn").mockImplementation(() => undefined);
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(cloudflareBlockPage());

    await POST(importRequest("https://moxfield.com/decks/abc123"));

    expect(warn).toHaveBeenCalledWith("Moxfield refused the import", "POST /api/import/url", {
      status: 403,
    });
    expect(error).not.toHaveBeenCalled();
  });
});

/** One source's answer, or its silence, and what the route makes of it. */
interface FailureCase {
  readonly what: string;
  readonly url: string;
  readonly source: () => Promise<Response>;
  readonly status: number;
  readonly code: string;
  readonly error: string;
}

const ARCHIDEKT_DECK = "https://archidekt.com/decks/123";

const FAILURES: readonly FailureCase[] = [
  {
    what: "a deck its source does not know",
    url: ARCHIDEKT_DECK,
    source: async () => new Response("{}", { status: 404 }),
    status: 422,
    code: "deck_not_found",
    error: "Deck not found or is private.",
  },
  {
    what: "a deck its source keeps private",
    url: ARCHIDEKT_DECK,
    source: async () => new Response("{}", { status: 403 }),
    status: 422,
    code: "deck_private",
    error: "Deck is private or access denied.",
  },
  {
    what: "a source that challenges the app",
    url: "https://tappedout.net/mtg-decks/atraxa",
    source: async () =>
      new Response("", { status: 403, headers: { "cf-mitigated": "challenge" } }),
    status: 422,
    code: "source_blocked",
    error: BOT_CHALLENGE_MESSAGE,
  },
  {
    what: "an address of no supported site",
    url: "https://example.com/deck/1",
    source: async () => new Response("{}"),
    status: 422,
    code: "source_not_recognised",
    error:
      "URL not recognised. Supported sources: Moxfield, Archidekt, TappedOut, MTGTop8, MTGDecks, AetherHub, EDHRec.",
  },
  {
    what: "a list without a card",
    url: "https://mtgdecks.net/Commander/bare",
    source: async () => new Response("# header only"),
    status: 422,
    code: "no_cards",
    error: "No cards found in this deck.",
  },
  {
    what: "an AetherHub address without a card",
    url: "https://aetherhub.com/Deck/Builder?m=",
    source: async () => new Response(""),
    status: 422,
    code: "no_cards",
    error: "AetherHub URL does not contain any cards",
  },
  {
    what: "a source that is down",
    url: ARCHIDEKT_DECK,
    source: async () => new Response("", { status: 503 }),
    status: 502,
    code: "source_unavailable",
    error: "Import failed.",
  },
  {
    what: "a source that does not answer in time",
    url: ARCHIDEKT_DECK,
    source: () => 
      Promise.reject(
        new DOMException(
          "The operation was aborted due to timeout",
          "TimeoutError"
        )
      ),
    status: 502,
    code: "source_unavailable",
    error: "Import failed.",
  },
  {
    what: "a source that cannot be reached",
    url: ARCHIDEKT_DECK,
    source: () =>
      Promise.reject(
        new TypeError("fetch failed", {
          cause: new Error("getaddrinfo ENOTFOUND archidekt.com"),
        })
      ),
    status: 502,
    code: "source_unavailable",
    error: "Import failed.",
  },
  {
    what: "an answer the importer cannot read",
    url: "https://edhrec.com/commanders/broken",
    source: async () => Response.json({ container: {} }),
    status: 500,
    code: "import_failed",
    error: "Import failed.",
  },
  {
    what: "a fault of our own",
    url: ARCHIDEKT_DECK,
    source: () => Promise.reject(new TypeError("x is not a function")),
    status: 500,
    code: "import_failed",
    error: "Import failed.",
  },
];

describe("POST /api/import/url when the deck cannot be imported", () => {
  afterEach(() => vi.restoreAllMocks());

  // AC-10-02: the dialog words the failure itself, so the route names it by a code.
  it.each(FAILURES)(
    "answers $status $code for $what",
    async ({ url, source, status, code, error }) => {
      vi.spyOn(logger, "error").mockImplementation(() => undefined);
      vi.spyOn(globalThis, "fetch").mockImplementation(source);

      const response = await POST(importRequest(url));

      expect(response.status).toBe(status);
      expect(await response.json()).toEqual({ error, code });
    }
  );
});
