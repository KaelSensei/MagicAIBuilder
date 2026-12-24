/**
 * URL-based deck import — multi-source.
 *
 * Supported sources:
 *   - Moxfield   : moxfield.com/decks/[id]
 *   - Archidekt  : archidekt.com/decks/[id]
 *   - TappedOut  : tappedout.net/mtg-decks/[slug]
 *   - MTGTop8    : mtgtop8.com/event?e=[id]&d=[id]
 *   - MTGDecks   : mtgdecks.net/Commander/[slug]
 *   - AetherHub  : aetherhub.com/Deck/Builder?m=...&sb=...&t=cmd
 *   - EDHRec     : edhrec.com/commanders/[slug] (average deck)
 *
 * All external calls happen server-side (called from /api/import/url).
 */

import type { DeckFormat } from "@/lib/deck/formats";
import { sourcePrinting, type PrintingFacts, type SourcePrinting } from "@/lib/deck/line-printing";

export type ImportSource =
  | "moxfield"
  | "archidekt"
  | "tappedout"
  | "mtgtop8"
  | "mtgdecks"
  | "aetherhub"
  | "edhrec";

export interface UrlImportCard {
  readonly name: string;
  readonly quantity: number;
  readonly isCommander: boolean;
  readonly isPartner: boolean;
  readonly isCompanion?: boolean;
  readonly zone: "main" | "sideboard" | "maybeboard";
  /** The printing the source names; absent when it names none (I-57 requirement 3.2). */
  readonly printing?: SourcePrinting;
  /** The tags its line carries, left out of the deck; absent when it has none (I-62 slice 1). */
  readonly tags?: readonly string[];
}

export interface UrlImportResult {
  readonly name: string;
  readonly source: ImportSource;
  readonly cards: readonly UrlImportCard[];
  readonly ignored: readonly string[];
  /**
   * The format the source lists the deck in, where the source's own value for it is confirmed:
   * Duel Commander on Archidekt and MTGTop8. Absent otherwise. Moxfield's value is not read: it
   * refuses the app's requests, so no answer of it confirms one (I-42 slice 5).
   */
  readonly format?: DeckFormat;
  /** What the player should know of the deck's format; absent for a Commander deck. */
  readonly formatNotice?: FormatNotice;
}

/** What a source says of its deck's format, worded by the import dialog. */
export type FormatNotice =
  /** The source names a format other than Commander, in its own word. */
  | { readonly kind: "other-format"; readonly format: string }
  /** The source does not mark the deck as a Commander deck. */
  | { readonly kind: "not-commander" }
  /** The deck is the average EDHREC computes, not a player's. */
  | { readonly kind: "average-deck" };

// ─── URL detection ─────────────────────────────────────────────────────────────

const SOURCE_PATTERNS: Array<{
  source: ImportSource;
  re: RegExp;
  extract: (m: RegExpExecArray) => string;
}> = [
  {
    source: "moxfield",
    re: /^https?:\/\/(?:www\.)?moxfield\.com\/decks\/([A-Za-z0-9_-]+)/,
    extract: (m) => m[1],
  },
  {
    source: "archidekt",
    re: /^https?:\/\/(?:www\.)?archidekt\.com\/decks?\/(\d+)/,
    extract: (m) => m[1],
  },
  {
    source: "tappedout",
    re: /^https?:\/\/(?:www\.)?tappedout\.net\/mtg-decks\/([^/?#]+)/,
    extract: (m) => m[1],
  },
  {
    source: "mtgtop8",
    re: /^https?:\/\/(?:www\.)?mtgtop8\.com\/event\?(?:[^#]*&)?d=(\d+)/,
    extract: (m) => m[1],
  },
  {
    source: "mtgdecks",
    re: /^https?:\/\/(?:www\.)?mtgdecks\.net\/([^/?#]+)\/([^/?#]+)/,
    extract: (m) => m[2],
  },
  {
    source: "aetherhub",
    re: /^https?:\/\/(?:www\.)?aetherhub\.com\/Deck\/Builder\?[^#]+/i,
    extract: (m) => m[0],
  },
  {
    source: "edhrec",
    re: /^https?:\/\/(?:www\.)?edhrec\.com\/commanders\/([^/?#]+)/,
    extract: (m) => m[1],
  },
];

export function detectSource(
  url: string
): { source: ImportSource; id: string } | null {
  const candidate = /^https?:\/\//.test(url) ? url : `https://${url}`;
  for (const { source, re, extract } of SOURCE_PATTERNS) {
    const m = re.exec(candidate);
    if (m) return { source, id: extract(m) };
  }

  // Tolerant Moxfield import: accept raw publicId-like strings (letters + digits + _-).
  // Avoid treating purely numeric values as Moxfield IDs (those often belong to other sources like Archidekt).
  if (/^[A-Za-z0-9_-]+$/.test(url) && /[A-Za-z_-]/.test(url)) {
    return { source: "moxfield", id: url };
  }

  return null;
}

import { HttpStatusError, httpGet, parseJson } from "@/lib/http";
import { normalizeImportedName } from "@/lib/scryfall/name-index";
import { parsePlainTextDecklist } from "./decklist-parse";
import { fetchMoxfieldJson } from "./moxfield-client";
import { UrlImportError } from "./url-import-failure";
import {
  isMtgTop8CommandZone,
  isMtgTop8DuelCommander,
  mtgTop8FormatCode,
} from "./mtgtop8-command-zone";

/**
 * The printing a site's card names, as a field to spread into the imported card.
 *
 * @param facts - the site's own values, unchecked; they come from a third party's payload
 * @returns the field, or nothing when the card names no printing in full
 */
function printingField(facts: PrintingFacts): Pick<UrlImportCard, "printing"> {
  const printing = sourcePrinting(facts);
  return printing ? { printing } : {};
}

// ─── Moxfield ─────────────────────────────────────────────────────────────────

interface MoxfieldCard {
  quantity: number;
  /** `scryfall_id` is the printing the deck's owner chose. */
  card: { name: string; scryfall_id?: unknown };
}

interface MoxfieldBoard {
  cards?: Record<string, MoxfieldCard>;
}

interface MoxfieldDeck {
  name: string;
  commanders?: Record<string, MoxfieldCard>;
  mainboard?: Record<string, MoxfieldCard>;
  format?: string;
  boards?: {
    commanders?: MoxfieldBoard;
    mainboard?: MoxfieldBoard;
    companions?: MoxfieldBoard;
    sideboard?: MoxfieldBoard;
    maybeboard?: MoxfieldBoard;
  };
}

/**
 * Prefers a Moxfield board, then a legacy top-level map.
 *
 * @param board - nested board, when the payload has one
 * @param fallback - legacy map used when the board is empty
 * @returns the card entries to import
 */
function moxfieldEntries(
  board: MoxfieldBoard | undefined,
  fallback?: Record<string, MoxfieldCard>
): readonly MoxfieldCard[] {
  const fromBoard = Object.values(board?.cards ?? {});
  if (fromBoard.length > 0) return fromBoard;
  return Object.values(fallback ?? {});
}

/** The command-zone flags of an imported card. */
type CommandZoneRole = Pick<UrlImportCard, "isCommander" | "isPartner">;

/** The flags of a card outside the command zone. */
const NO_COMMAND_ZONE_ROLE: CommandZoneRole = {
  isCommander: false,
  isPartner: false,
};

/**
 * The role of the card at `position` in a source's list of commanders.
 *
 * CR 702.124a: two commanders with partner can both be a deck's commanders, so the second card
 * listed is filed as the partner. The importer does not judge the pair: the deck store's
 * `setPartner` refuses one that cannot share the command zone (CR 702.124). A third card gets no
 * role and joins the main deck.
 *
 * @param position - zero-based index of the card in the source's commander list
 * @returns the commander flags that card imports with
 */
function commandZoneRole(position: number): CommandZoneRole {
  return { isCommander: position === 0, isPartner: position === 1 };
}

interface MoxfieldAppendOptions {
  readonly commandZone?: boolean;
  readonly companion?: boolean;
}

/**
 * Appends one Moxfield board onto the import list.
 *
 * @param cards - import list being built
 * @param entries - cards on the board
 * @param zone - deck zone those cards belong to
 * @param options - command-zone ordering or companion flag
 */
function appendMoxfieldCards(
  cards: UrlImportCard[],
  entries: readonly MoxfieldCard[],
  zone: UrlImportCard["zone"],
  options?: MoxfieldAppendOptions
): void {
  for (const [index, entry] of entries.entries()) {
    const imported: UrlImportCard = {
      name: entry.card.name,
      quantity: entry.quantity,
      ...(options?.commandZone === true
        ? commandZoneRole(index)
        : NO_COMMAND_ZONE_ROLE),
      zone,
      ...printingField({ scryfallId: entry.card.scryfall_id }),
    };
    cards.push(options?.companion === true ? { ...imported, isCompanion: true } : imported);
  }
}

/**
 * What to say of a Moxfield deck that is not of a Commander-like format.
 *
 * @param format - format string from Moxfield, if any
 * @returns the notice, or undefined when the format is acceptable or absent
 */
function moxfieldFormatNotice(format: string | undefined): FormatNotice | undefined {
  if (!format) return undefined;
  const normalized = format.toLowerCase();
  if (normalized === "commander" || normalized === "edh" || normalized === "duel") return undefined;
  return { kind: "other-format", format };
}

async function importMoxfield(id: string): Promise<UrlImportResult> {
  const data = parseJson<MoxfieldDeck>(
    await fetchMoxfieldJson(`https://api2.moxfield.com/v3/decks/all/${id}`)
  );
  const cards: UrlImportCard[] = [];
  appendMoxfieldCards(cards, moxfieldEntries(data.boards?.commanders, data.commanders), "main", {
    commandZone: true,
  });
  appendMoxfieldCards(cards, moxfieldEntries(data.boards?.mainboard, data.mainboard), "main");
  appendMoxfieldCards(cards, moxfieldEntries(data.boards?.companions), "main", { companion: true });
  appendMoxfieldCards(cards, moxfieldEntries(data.boards?.sideboard), "sideboard");
  appendMoxfieldCards(cards, moxfieldEntries(data.boards?.maybeboard), "maybeboard");

  return {
    name: data.name,
    source: "moxfield",
    cards,
    ignored: [],
    formatNotice: moxfieldFormatNotice(data.format),
  };
}

// ─── Archidekt ────────────────────────────────────────────────────────────────

interface ArchidektCard {
  quantity: number;
  /**
   * The printing: `uid` is its Scryfall id (read on https://archidekt.com/api/decks/25314868/,
   * 2026-12-22). `oracleCard.uid`, not read here, is the card's Oracle id.
   */
  card: {
    uid?: unknown;
    collectorNumber?: unknown;
    edition?: { editioncode?: unknown } | null;
    oracleCard: { name: string };
  };
  categories: string[];
}

interface ArchidektCategory {
  name: string;
  includedInDeck?: boolean;
}

interface ArchidektDeck {
  name: string;
  cards: ArchidektCard[];
  /** Category metadata — the source of truth for what the deck actually runs */
  categories?: ArchidektCategory[];
  /** One of Archidekt's format codes; see {@link ARCHIDEKT_FORMAT}. */
  deckFormat?: number;
}

/**
 * Archidekt's codes for the formats the import tells apart, under its own names in its site bundle:
 * `EDH: 3`, `DUEL_COMMANDER: 12` (https://archidekt.com/search/decks, read 2026-12-24). Its
 * `ONE_V_ONE_COMMANDER: 11` is another format, which the app does not have.
 */
const ARCHIDEKT_FORMAT = { commander: 3, duelCommander: 12 } as const;

/** What an Archidekt deck's format code tells the import. */
function archidektFormat(
  code: number | undefined
): Pick<UrlImportResult, "format" | "formatNotice"> {
  switch (code) {
    case undefined:
    case ARCHIDEKT_FORMAT.commander:
      return {};
    case ARCHIDEKT_FORMAT.duelCommander:
      return { format: "duel" };
    default:
      return { formatNotice: { kind: "not-commander" } };
  }
}

/**
 * Resolves the zone an Archidekt card belongs to.
 *
 * Archidekt models Maybeboard/Sideboard/Considering (and any custom name) as
 * categories flagged `includedInDeck: false` — importing those into the main
 * zone would silently change the deck's contents. The name check backstops
 * the two conventional names when the metadata is absent from a payload.
 */
function archidektZone(
  cardCategories: readonly string[],
  notIncluded: ReadonlySet<string>
): UrlImportCard["zone"] {
  for (const category of cardCategories) {
    const lower = category.toLowerCase();
    if (lower === "sideboard") return "sideboard";
    if (notIncluded.has(lower) || lower === "maybeboard" || lower === "considering") {
      return "maybeboard";
    }
  }
  return "main";
}

async function importArchidekt(id: string): Promise<UrlImportResult> {
  const res = await httpGet(`https://archidekt.com/api/decks/${id}/`);
  const data = parseJson<ArchidektDeck>(await res.json());
  const cards: UrlImportCard[] = [];

  const notIncluded = new Set(
    (data.categories ?? [])
      .filter((c) => c.includedInDeck === false)
      .map((c) => c.name.toLowerCase())
  );

  // Archidekt has no partner flag: both halves of a pair sit in the Commander category, so a
  // card's rank within that category decides its command-zone role, as for Moxfield.
  let commanderPosition = 0;
  for (const entry of data.cards ?? []) {
    const inCommanderCategory = entry.categories.some(
      (c) => c.toLowerCase() === "commander"
    );
    const role = inCommanderCategory
      ? commandZoneRole(commanderPosition)
      : NO_COMMAND_ZONE_ROLE;
    if (inCommanderCategory) commanderPosition += 1;

    cards.push({
      name: entry.card.oracleCard.name,
      quantity: entry.quantity,
      ...role,
      zone: inCommanderCategory ? "main" : archidektZone(entry.categories, notIncluded),
      ...printingField({
        scryfallId: entry.card.uid,
        setCode: entry.card.edition?.editioncode,
        collectorNumber: entry.card.collectorNumber,
      }),
    });
  }

  return {
    name: data.name,
    source: "archidekt",
    cards,
    ignored: [],
    ...archidektFormat(data.deckFormat),
  };
}

// ─── TappedOut ────────────────────────────────────────────────────────────────
// TappedOut exposes a plain-text export at /mtg-decks/[slug]/?fmt=txt

async function importTappedOut(slug: string): Promise<UrlImportResult> {
  const res = await httpGet(
    `https://tappedout.net/mtg-decks/${slug}/?fmt=txt`,
    { headers: { Accept: "text/plain" } }
  );
  const text = await res.text();

  if (!text.trim()) throw new UrlImportError("no_cards", "Deck is empty or not accessible.");

  const cards = parsePlainTextDecklist(text);
  if (cards.length === 0) throw new UrlImportError("no_cards", "No cards found in this deck.");

  const nameMatch = /^#\s*(\S.*)$/m.exec(text);
  const name = nameMatch ? nameMatch[1].trim() : `TappedOut deck (${slug})`;

  return { name, source: "tappedout", cards, ignored: [] };
}

// ─── MTGTop8 ──────────────────────────────────────────────────────────────────

/**
 * Files an MTGTop8 Commander deck's sideboard into the command zone, in the export's order.
 *
 * @param cards - the export's cards, the main deck then the sideboard
 * @returns the main deck, then the commander and the partner when there is a second card
 */
function mtgTop8CommandZone(cards: readonly UrlImportCard[]): UrlImportCard[] {
  const commandZone = cards
    .filter((card) => card.zone === "sideboard")
    .map((card, position): UrlImportCard => ({
      ...card,
      ...commandZoneRole(position),
      zone: "main",
    }));
  return [...cards.filter((card) => card.zone !== "sideboard"), ...commandZone];
}

/**
 * Imports an MTGTop8 deck from the plain-text export its deck page links as "MTGO".
 *
 * The export lists the main deck, then a `Sideboard` heading; it carries no deck name. Recorded
 * on 2026-11-19 in `fixtures/mtgtop8-mtgo-export-v1.ts` (https://www.mtgtop8.com/mtgo?d=913975).
 * A Commander deck lists its commander under `Sideboard`, as MTGO does; `isMtgTop8CommandZone`
 * decides when those cards are the command zone. There is no HTML fallback: the deck page needs
 * the event id the export does not, and its card names sit in markup the text parser cannot read
 * (DI-01-F1, DI-01-F2).
 *
 * @param deckId - the deck id (`d=`) from the deck URL
 * @param formatCode - the deck URL's format code (`f=`), or null when it has none
 * @returns the deck's cards: the main deck, then the sideboard or the command zone
 * @throws HttpStatusError 404 "Deck not found or is private." when MTGTop8 answers 404 or its
 *   export lists no card, the answer a deck id with no deck behind it gets
 */
async function importMtgTop8(
  deckId: string,
  formatCode: string | null
): Promise<UrlImportResult> {
  const res = await httpGet(`https://www.mtgtop8.com/mtgo?d=${deckId}`, {
    headers: { Accept: "text/plain" },
  });
  const exported = parsePlainTextDecklist(await res.text());
  if (exported.length === 0)
    throw new HttpStatusError(404, "Deck not found or is private.");
  const cards = isMtgTop8CommandZone(exported, formatCode)
    ? mtgTop8CommandZone(exported)
    : exported;

  return {
    name: `MTGTop8 deck #${deckId}`,
    source: "mtgtop8",
    cards,
    ignored: [],
    ...(isMtgTop8DuelCommander(formatCode) ? { format: "duel" } : {}),
  };
}

// ─── MTGDecks ─────────────────────────────────────────────────────────────────
// mtgdecks.net provides a text export at /[format]/[slug]/txt

/**
 * Returns the public MTGDecks format and slug path used by its text endpoint.
 *
 * @param url - A detected public MTGDecks deck URL.
 * @returns The format and deck slug separated by a slash.
 */
function mtgDecksPath(url: string): string {
  const candidate = /^https?:\/\//.test(url) ? url : `https://${url}`;
  const pathParts = new URL(candidate).pathname.split("/").filter(Boolean);
  const format = pathParts[0];
  const slug = pathParts[1];

  if (!format || !slug) {
    throw new Error("MTGDecks URL is missing its format or deck identifier.");
  }

  return `${format}/${slug}`;
}

async function importMtgDecks(deckPath: string, slug: string): Promise<UrlImportResult> {
  const res = await httpGet(
    `https://mtgdecks.net/${deckPath}/txt`,
    { headers: { Accept: "text/plain, text/html" } }
  );
  const text = await res.text();
  const cards = parsePlainTextDecklist(text);

  if (cards.length === 0) throw new UrlImportError("no_cards", "No cards found in this deck.");

  return { name: `MTGDecks: ${slug}`, source: "mtgdecks", cards, ignored: [] };
}

/**
 * Files the `sb` list of a Commander builder URL into the command zone, in AetherHub's order.
 *
 * @param text - the `sb` parameter, one "N Card Name" per line
 * @returns the commander, then the partner when `sb` names a second card
 */
function aetherHubCommandZone(text: string): UrlImportCard[] {
  return parsePlainTextDecklist(text).map((card, position) => ({
    ...card,
    ...commandZoneRole(position),
  }));
}

/**
 * Imports AetherHub's documented builder-URL payload without scraping a public page.
 *
 * `m` is the main deck; `sb` is the command zone when `t=cmd`, and the sideboard otherwise.
 *
 * @param url - a detected `aetherhub.com/Deck/Builder` URL
 * @returns the deck's cards, with a format notice when it is not marked as Commander
 * @throws UrlImportError `no_cards` "AetherHub URL does not contain any cards" when `m` and `sb` list no card
 */
function importAetherHub(url: string): UrlImportResult {
  const params = new URL(url).searchParams;
  const main = parsePlainTextDecklist(params.get("m") ?? "");
  const sideboardText = params.get("sb") ?? "";
  const isCommander = params.get("t") === "cmd";
  const sideboard = isCommander
    ? aetherHubCommandZone(sideboardText)
    : parsePlainTextDecklist(`Sideboard\n${sideboardText}`);

  if (main.length === 0 && sideboard.length === 0) {
    throw new UrlImportError("no_cards", "AetherHub URL does not contain any cards");
  }

  return {
    name: "AetherHub deck",
    source: "aetherhub",
    cards: [...main, ...sideboard],
    ignored: [],
    ...(isCommander ? {} : { formatNotice: { kind: "not-commander" } }),
  };
}

// ─── EDHRec ───────────────────────────────────────────────────────────────────
// EDHRec average deck JSON: /json_to_card.json?commanders=[slug]

async function importEdhrec(commanderSlug: string): Promise<UrlImportResult> {
  const res = await httpGet(
    `https://json.edhrec.com/pages/commanders/${commanderSlug}.json`
  );
  interface EdhrecImportJson {
    container?: {
      json_dict?: {
        cardlists?: Array<{ tag: string; cardviews: Array<{ name: string }> }>;
        card?: { name: string };
      };
    };
  }
  const data = parseJson<EdhrecImportJson>(await res.json());

  const dict = data.container?.json_dict;
  if (!dict) throw new Error("EDHRec returned unexpected data.");

  const cards: UrlImportCard[] = [];
  const seenNames = new Set<string>();

  // Commander card
  if (dict.card?.name) {
    cards.push({ name: dict.card.name, quantity: 1, isCommander: true, isPartner: false, zone: "main" });
    seenNames.add(normalizeImportedName(dict.card.name));
  }

  // Top cards from each category (take first 99 to build a complete deck)
  const cardlists = dict.cardlists ?? [];
  let mainCount = 0;
  for (const list of cardlists) {
    for (const view of list.cardviews ?? []) {
      if (mainCount >= 99) break;
      const key = normalizeImportedName(view.name);
      if (!key || seenNames.has(key)) continue;
      seenNames.add(key);
      cards.push({ name: view.name, quantity: 1, isCommander: false, isPartner: false, zone: "main" });
      mainCount++;
    }
  }

  const commanderName = dict.card?.name ?? commanderSlug;
  return {
    name: `EDHRec average deck — ${commanderName}`,
    source: "edhrec",
    cards,
    ignored: [],
    formatNotice: { kind: "average-deck" },
  };
}

// ─── Public entry point ────────────────────────────────────────────────────────

/**
 * Fetches a deck from its address on a supported site.
 *
 * @param url - the deck's address, with or without its scheme, or a Moxfield public id
 * @returns the deck's cards, as its source lists them
 * @throws UrlImportError when the address is no supported one or lists no card; also the HTTP
 *   client's and Moxfield's own errors. `urlImportFailureCode` reads them all
 */
export async function importFromUrl(url: string): Promise<UrlImportResult> {
  const detected = detectSource(url.trim());
  if (!detected) {
    throw new UrlImportError(
      "source_not_recognised",
      "URL not recognised. Supported sources: Moxfield, Archidekt, TappedOut, MTGTop8, MTGDecks, AetherHub, EDHRec."
    );
  }

  const { source, id } = detected;
  switch (source) {
    case "moxfield":   return importMoxfield(id);
    case "archidekt":  return importArchidekt(id);
    case "tappedout":  return importTappedOut(id);
    case "mtgtop8":    return importMtgTop8(id, mtgTop8FormatCode(url.trim()));
    case "mtgdecks":   return importMtgDecks(mtgDecksPath(url.trim()), id);
    case "aetherhub":  return importAetherHub(id);
    case "edhrec":     return importEdhrec(id);
  }
}
