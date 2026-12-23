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
 * The match may also be far from the text ("Sol Rng" gives Oathsworn Giant), so it is checked
 * (`name-closeness.ts`). Without a match that passes, the names the first word completes to are
 * tried: `GET /cards/autocomplete?q=` gives up to 20 English card names
 * (https://scryfall.com/docs/api/cards/autocomplete, read 2026-11-12), "Sol Ring" among those for
 * "Sol" (checked on the live endpoint, 2026-12-23).
 *
 * @module scryfall/close-name
 */
import { ScryfallApiError } from "./api-error";
import { SCRYFALL_API } from "./constants";
import { isRecord } from "@/lib/guards";
import { isScryfallCard } from "./guards";
import { closestName, isCloseToCard } from "./name-closeness";
import { scryfallCollectionLookupName } from "./name-index";
import { scheduleScryfallRequest } from "./request-queue";
import type { ScryfallCard } from "./types";

/**
 * Longest wait for one answer, in milliseconds, counted from the request's turn. The queue sends
 * nothing else meanwhile, so it is the budget `client.ts` gives its own requests.
 */
export const CLOSE_NAME_TIMEOUT_MS = 10_000;

/** One request, in its turn; null when Scryfall answers 404. */
async function askScryfall(
  path: string,
  query: Record<string, string>,
  signal: AbortSignal
): Promise<unknown> {
  const url = `${SCRYFALL_API}${path}?${new URLSearchParams(query)}`;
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
  return response.json();
}

/** One `/cards/named` lookup, by the front face of a double-faced name. */
async function askNamed(
  match: "fuzzy" | "exact",
  name: string,
  signal: AbortSignal
): Promise<ScryfallCard | null> {
  const query = { [match]: scryfallCollectionLookupName(name) };
  const card = await askScryfall("/cards/named", query, signal);
  return isScryfallCard(card) ? card : null;
}

/** The names Scryfall completes a name's first word to. */
async function askNamesLike(
  name: string,
  signal: AbortSignal
): Promise<readonly string[]> {
  const [firstWord] = name.trim().split(/[\s,]/);
  const query = { q: firstWord };
  const catalog = await askScryfall("/cards/autocomplete", query, signal);
  return isRecord(catalog) && Array.isArray(catalog.data)
    ? catalog.data.filter((entry) => typeof entry === "string")
    : [];
}

/**
 * The one card a misspelt or partial name probably means, in the printing its English name finds.
 * It takes one to three requests: the fuzzy match, the completion when that match is missing or
 * far from the name, and the English printing when the card found is not in it.
 *
 * @param name - the name as the player wrote it; a double-faced name goes by its front face
 * @param signal - gives the lookup up: a request still waiting its turn is then never sent
 * @returns the card, or null when Scryfall knows none or several, or none that is close
 * @throws {ScryfallApiError} when Scryfall answers another failure; with status 429, unsent, while
 *   the queue's 429 block runs
 * @throws {DOMException} when the lookup is given up, or gets no answer in time
 */
export async function findCloseCard(
  name: string,
  signal: AbortSignal
): Promise<ScryfallCard | null> {
  const match = await askNamed("fuzzy", name, signal);
  if (match && isCloseToCard(name, match)) {
    return !match.lang || match.lang === "en"
      ? match
      : askNamed("exact", match.name, signal);
  }
  const suggestion = closestName(name, await askNamesLike(name, signal));
  return suggestion === null ? null : askNamed("exact", suggestion, signal);
}
