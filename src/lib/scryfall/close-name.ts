/**
 * Scryfall's fuzzy card-name lookup, for a name no card bears as it is written (I-10).
 *
 * Card catalog context, browser side: the import dialog asks it for the card a misspelt line
 * probably means. Each request waits its turn in the runtime's Scryfall queue
 * (`request-queue.ts`) and can be given up, which `getCardByNameFuzzy` of `client.ts` cannot; that
 * module is part of the builder's first load, and this one arrives with the dialog.
 *
 * `GET /cards/named?fuzzy=` allows misspellings and partial words, and answers only when "the
 * server is confident that you unambiguously identified a unique name"
 * (https://scryfall.com/docs/api/cards/named, read 2026-11-20). An unknown name and an ambiguous
 * one ("Bolt") both answer 404, the second with `type: "ambiguous"`. It also matches names printed
 * in other languages, and then answers with that printing: "Anneau solaire" gives the French Sol
 * Ring (both checked on the live endpoint, 2026-12-23).
 *
 * @module scryfall/close-name
 */
import { ScryfallApiError } from "./api-error";
import { SCRYFALL_API } from "./constants";
import { isScryfallCard } from "./guards";
import { scryfallCollectionLookupName } from "./name-index";
import { scheduleScryfallRequest } from "./request-queue";
import type { ScryfallCard } from "./types";

/**
 * Longest wait for one answer, in milliseconds, counted from the request's turn. The queue sends
 * nothing else meanwhile, so it is the budget `client.ts` gives its own requests.
 */
export const CLOSE_NAME_TIMEOUT_MS = 10_000;

/** One `/cards/named` lookup; null when Scryfall answers 404. */
async function askNamed(
  match: "fuzzy" | "exact",
  name: string,
  signal: AbortSignal
): Promise<ScryfallCard | null> {
  const params = new URLSearchParams({
    [match]: scryfallCollectionLookupName(name),
  });
  const url = `${SCRYFALL_API}/cards/named?${params}`;
  const response = await scheduleScryfallRequest(url, () =>
    fetch(url, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.any([
        signal,
        AbortSignal.timeout(CLOSE_NAME_TIMEOUT_MS),
      ]),
    })
  );
  if (response.status === 404) return null;
  if (!response.ok) {
    throw new ScryfallApiError(response.status, response.statusText);
  }
  const card: unknown = await response.json();
  return isScryfallCard(card) ? card : null;
}

/**
 * The one card a misspelt or partial name probably means, in the printing its English name finds.
 *
 * @param name - the name as the player wrote it; a double-faced name goes by its front face
 * @param signal - gives the lookup up: a request still waiting its turn is then never sent
 * @returns the card, or null when Scryfall knows none or several
 * @throws {ScryfallApiError} when Scryfall answers another failure; with status 429, unsent, while
 *   the queue's 429 block runs
 * @throws {DOMException} when the lookup is given up, or gets no answer in time
 */
export async function findCloseCard(
  name: string,
  signal: AbortSignal
): Promise<ScryfallCard | null> {
  const card = await askNamed("fuzzy", name, signal);
  if (!card?.lang || card.lang === "en") return card;
  return askNamed("exact", card.name, signal);
}
