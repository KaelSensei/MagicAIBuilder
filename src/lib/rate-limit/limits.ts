/**
 * Every rate limit of the site: how many requests, over what time, counted
 * where. `checkRateLimit` enforces these numbers, so they are written once.
 *
 * Shared kernel, data only. `lib/api/route-limits.ts` says which route spends
 * which limit.
 *
 * Two tiers. A `shared` limit is counted in PostgreSQL for all server
 * instances together, at the cost of one write per request: it is for what
 * hurts when abused. An `instance` limit is counted in each instance's memory
 * and costs nothing: it is for frequent reads that a cache mostly answers,
 * where a looser limit does no harm.
 *
 * @module rate-limit/limits
 */
import { PUBLIC_DECK_READS_PER_CLIENT } from "@/lib/deck/public-read-policy";
import {
  COMBO_LOOKUP_WINDOW_MS,
  COMBO_LOOKUPS_PER_CLIENT,
  SPELLBOOK_CALLS_PER_WINDOW,
} from "@/modules/combos";
import type { SlowdownRule } from "./rate-limit-store";

/** Where a limit is counted. */
export type RateLimitTier = "shared" | "instance";

/** At most `requests` per `windowMs`, for one subject. */
export interface RateLimit {
  readonly tier: RateLimitTier;
  readonly requests: number;
  readonly windowMs: number;
}

const MINUTE = 60_000;
const QUARTER_HOUR = 15 * MINUTE;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

function shared(requests: number, windowMs: number): RateLimit {
  return { tier: "shared", requests, windowMs };
}

function perInstance(requests: number, windowMs: number): RateLimit {
  return { tier: "instance", requests, windowMs };
}

/** The limits, by name. The name is also what the shared table shows of a counter. */
export const RATE_LIMITS = {
  // Per client address.
  signup: shared(5, QUARTER_HOUR),
  /**
   * Wrong passwords, all addresses together (I-61 requirement 8.2). A shop or
   * a school shares an address, so it stays well above what one person needs.
   */
  "sign-in-client": shared(50, QUARTER_HOUR),
  /** Wrong codes of a second step, all accounts together, as for passwords. */
  "second-step-client": shared(50, QUARTER_HOUR),
  /**
   * Starts of a sign-in with a passkey. The page asks for one when it opens, for the browser's
   * autofill, and a new one every four minutes while it stays on screen.
   */
  "passkey-challenge": shared(150, QUARTER_HOUR),
  /** Passkeys shown at sign-in, right or not. They cannot be guessed: this limits the work. */
  "passkey-sign-in": shared(50, QUARTER_HOUR),
  /** Decks read from other sites: the URL import and the Moxfield profile import together. */
  import: shared(10, MINUTE),
  "bug-report-address": shared(5, QUARTER_HOUR),
  /**
   * A request that misses all 250 ids sends ceil(250 / 75) = 4 collection
   * requests to Scryfall, and one more for the at most 75 printings they bring
   * to the table, 500 ms apart in the queue (`ENDPOINT_SPACING_MS`): 2.5 s of
   * it. Six such requests hold the queue 15 s a minute.
   */
  "cards-platform": shared(6, MINUTE),
  "precon-comparison": shared(6, MINUTE),
  "cache-fill-cards": perInstance(120, MINUTE),
  "cache-fill-search": perInstance(60, MINUTE),
  combos: perInstance(COMBO_LOOKUPS_PER_CLIENT, COMBO_LOOKUP_WINDOW_MS),
  "deck-read": perInstance(PUBLIC_DECK_READS_PER_CLIENT, MINUTE),
  /**
   * Visits to gift pages: a few queries each and one Scryfall request at most, none for the printings
   * read that day. A family shares an address; a script that tries links learns nothing (72 bits).
   */
  "gift-page": perInstance(60, MINUTE),
  /**
   * Reads of what is reserved on a gift page, and of one's own reservations: a few queries each. The
   * page asks again after each change.
   */
  "gift-marks": perInstance(60, MINUTE),
  meta: perInstance(30, MINUTE),
  "meta-history": perInstance(30, MINUTE),
  /**
   * The app's own budget: Scryfall sets none on `*.scryfall.io`
   * (https://scryfall.com/docs/api/rate-limits, read 2026-11-11).
   * `ProxyExportModal` asks at once for the front image of every distinct
   * main-deck card, at most 100 for a Commander deck (`buildProxySlots`). 300
   * covers a full sheet, a retry and a second deck, and stops one client from
   * pulling the image CDN through this server in bulk.
   */
  "proxy-card-image": perInstance(300, MINUTE),

  // Per account.
  "ai-build": shared(5, MINUTE),
  "ai-suggest": shared(10, MINUTE),
  "search-translate": shared(10, MINUTE),
  "collection-import": shared(10, MINUTE),
  "collection-precon": shared(10, MINUTE),
  /** A first read of a collection can cost ten Scryfall requests. */
  "deck-completion": shared(6, MINUTE),
  /** Asked card by card, from cached data once the collection was read. */
  "deck-substitute": shared(12, MINUTE),
  /** Applying a reviewed change set and taking it back; an apply reads Scryfall and Spellbook. */
  "deck-change-set": shared(20, MINUTE),
  /** Creating, renaming and deleting a deck's builds. */
  "deck-build": shared(30, MINUTE),
  /** A build made from a pasted list, which reads Scryfall as an import does. */
  "deck-build-list": shared(6, MINUTE),
  /** Comparing the player's own decks: a read of up to 500 of them. */
  "deck-near-duplicates": shared(6, MINUTE),
  /** Editing a build's cards: the page sends one request at a time, half a second apart. */
  "deck-build-cards": shared(120, MINUTE),
  /** I-38 requirement 7.3: "for example once an hour". */
  "account-export": shared(1, HOUR),
  /**
   * A preview costs at most five Scryfall searches, 500 ms apart
   * (`ENDPOINT_SPACING_MS`), and none when somebody saw the same rule that day:
   * twelve hold the queue 30 s a minute at worst.
   */
  "printing-preview": shared(12, MINUTE),
  /**
   * The cards added to decks by name. A browser tab groups them and asks every
   * three seconds at most (`ASK_SPACING_MS` in `ask-printing-rule.ts`), so one
   * tab never goes past it.
   */
  "printing-resolve": shared(20, MINUTE),
  /**
   * Pins a printing, unpins one or lists them all. A pin of a printing nobody read that day costs
   * Scryfall one request, 500 ms apart: at most half a minute of the queue. A list costs four, once.
   */
  "printing-pin": shared(60, MINUTE),
  /**
   * Reads a part of the wanted list, adds a card to it or moves an item to another printing. Each
   * costs Scryfall one request at most, and none for the printings read that day.
   */
  "wanted-list-cards": shared(60, MINUTE),
  /** Changes, moves or removes a wanted item: a few rows of one's own, moved one press at a time. */
  "wanted-list-edit": shared(120, MINUTE),
  /**
   * Checks a pasted list or adds it: three Scryfall requests at most for its 200 cards, 500 ms apart
   * in the queue, and none for the printings read that day. Twelve hold the queue 18 s a minute.
   */
  "wanted-list-paste": shared(12, MINUTE),
  /**
   * Weighs the wanted list against the player's decks, or writes what they confirmed: every deck and
   * every wanted item in a few queries, and as many Scryfall requests as a paste for a first preview.
   */
  "wanted-list-fill": shared(12, MINUTE),
  /** The whole wanted list as text: a list has no maximum, so this read is the longest of them. */
  "wanted-list-export": shared(12, MINUTE),
  /** Lists the player's deck projects or opens one: each computes them from all their decks. */
  "deck-project-read": shared(60, MINUTE),
  /** Creates, renames or deletes a deck project, puts a deck in a slot or skips one: one press each. */
  "deck-project-edit": shared(60, MINUTE),
  /** Plans a commander, which costs Scryfall one request: thirty hold the queue 15 s a minute. */
  "deck-project-plan": shared(30, MINUTE),
  /** Reads or changes the player's gift link: one row of their own. */
  "gift-link": shared(30, MINUTE),
  /**
   * New gift reservations, by guests too: ten active ones a list and a browser, and a family behind
   * one address. It slows a script that would reserve everything with new keys; it cannot stop one.
   */
  "gift-reserve": shared(30, QUARTER_HOUR),
  /** Gift reservations marked bought, renewed or given up. */
  "gift-reservation": shared(60, QUARTER_HOUR),
  /**
   * A whole deck under the player's rule: eight Scryfall searches for 100 cards nobody asked for
   * that day, and a few collection reads.
   */
  "deck-printings": shared(6, MINUTE),
  "bug-report-account": shared(5, QUARTER_HOUR),
  /** Stops a script that tries names to learn which are taken, or holds many in turn. */
  "username-change": shared(20, QUARTER_HOUR),
  "profile-change": shared(30, QUARTER_HOUR),
  "api-key-create": shared(10, QUARTER_HOUR),
  /** Adding and renaming passkeys, and showing one as a proof. One proof or one passkey takes two requests. */
  "passkey-account": shared(60, QUARTER_HOUR),
  /** Round trips to Google that link it to the account. Each writes a row and asks Google once. */
  "google-link": shared(10, QUARTER_HOUR),
  /** Turning two-step on and off, and new recovery codes. */
  "two-step-account": shared(30, QUARTER_HOUR),
  "player-stats": perInstance(30, MINUTE),

  /*
   * Community writes, per account (I-38 requirement 5.3). The requirement gives
   * no number: ten for what a player composes or a moderator has to read,
   * thirty for what is one press. An edit counts as a comment; undoing a
   * rating, a vote or a follow counts as one.
   */
  "community-comment": shared(10, MINUTE),
  "community-rating": shared(10, MINUTE),
  "community-report": shared(10, MINUTE),
  "community-package": shared(10, MINUTE),
  "community-vote": shared(30, MINUTE),
  "community-follow": shared(30, MINUTE),

  /** Per API key. Read-only, and `/api/v1` avoids a write per request. */
  "api-key": perInstance(120, MINUTE),
  /** One counter for all of an instance's calls to Commander Spellbook. */
  "spellbook-upstream": perInstance(
    SPELLBOOK_CALLS_PER_WINDOW,
    COMBO_LOOKUP_WINDOW_MS
  ),
} as const satisfies Readonly<Record<string, RateLimit>>;

/** The name of a limit. */
export type RateLimitName = keyof typeof RATE_LIMITS;

/** Wrong passwords, or codes, in a row before the next one has to wait. */
const FREE_FAILURES = 5;
const NO_WAIT: readonly number[] = Array.from(
  { length: FREE_FAILURES - 1 },
  () => 0
);

/**
 * Wrong passwords in a row for one address (I-61 requirement 8.3): the fifth
 * makes the next attempt wait 15 seconds, each one after that twice as long,
 * up to 15 minutes. The requirement sets five, the doubling and the cap; the
 * first wait and the day after which the count is forgotten are this file's. The codes
 * of a second step follow the same rule, under counters of their own.
 */
export const PASSWORD_SLOWDOWN: SlowdownRule = {
  kind: "slowdown",
  waitsMs: [
    ...NO_WAIT,
    ...[15, 30, 60, 120, 240, 480, 900].map((seconds) => seconds * 1000),
  ],
  forgetAfterMs: DAY,
};

/** How long a network an account signed in from is known as its own (I-61 requirement 8.5). */
export const KNOWN_NETWORK_MS = 30 * DAY;
