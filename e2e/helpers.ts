/**
 * Shared steps for the Playwright specs: page set-up, and the deck and card
 * calls that seed and read test data through the app's own API. Only the
 * idempotent calls, reads and the teardown delete, are resent after a
 * connection reset (see `IDEMPOTENT_MAX_RETRIES`).
 *
 * The e2e Postgres volume is wiped between gate runs, so every test seeds what
 * it needs. Write calls work because `PLAYWRIGHT_TEST=1` bypasses auth on the
 * server. `fixtures.ts` wraps the deck calls in the `seededDeck` fixture, which
 * also deletes the deck after the test.
 *
 * @module e2e/helpers
 */
import {
  expect,
  type APIRequestContext,
  type APIResponse,
  type Locator,
  type Page,
} from "@playwright/test";

/**
 * What the app keeps in localStorage once a player dismissed the start panel, and once they hid the
 * first deck checklist (`src/lib/onboarding/first-build-memory.ts`)
 */
const ONBOARDING_DISMISSED = {
  "mab-onboarding-done": "true",
  "mab-first-deck-checklist": "hidden",
};

/**
 * How long the builder may take to give up a write the server keeps failing
 * while it still reads the deck: three more attempts after 1, 2 and 5 seconds
 * (`src/lib/deck/saving-pause.ts`), then the edit is taken back in words.
 */
export const WRITE_GIVEN_UP_MS = 20_000;

/**
 * The text a person can see, on a route that has a `loading.tsx`.
 *
 * While React puts the streamed page in place of the loading one, the document can hold a second,
 * hidden copy of it. `getByText` then matches twice, and Playwright fails a strict assertion at once
 * instead of waiting for the copy to go.
 */
export function visibleText(page: Page, text: string | RegExp): Locator {
  return page.getByText(text).filter({ visible: true });
}

/**
 * Keep the first-run start panel of an empty deck and the first deck checklist (I-39) out of the
 * whole test.
 *
 * For unauthenticated clients (which is what the e2e harness is — auth is only
 * bypassed server-side) the panel's "dismissed" flag lives in localStorage.
 * Seeding it before any navigation leaves an empty builder without the panel
 * and its buttons. The checklist shows under a guest's cards, or an only deck's, and which test
 * runs with a single deck in the database depends on the run. Must be called before the first
 * `page.goto`.
 */
export async function suppressOnboarding(page: Page): Promise<void> {
  await page.addInitScript((dismissed) => {
    try {
      for (const [key, value] of Object.entries(dismissed)) {
        window.localStorage.setItem(key, value);
      }
    } catch {
      // localStorage may be unavailable — nothing to do
    }
  }, ONBOARDING_DISMISSED);
}

/**
 * Create a fresh deck from the header "New Deck" button and land on the builder,
 * **interactive**.
 *
 * `waitForURL` alone returns the moment the client-side navigation commits the
 * address — well before the route is usable. The builder renders a transient
 * `!deck` branch ("Loading deck…") while the store syncs, and React is still
 * hydrating the freshly-pushed route. A click dispatched in that window can be
 * swallowed: the listener has attached and calls `preventDefault`, but the
 * router is not ready to act on it, so the native navigation is cancelled and
 * no client-side one replaces it. The page simply stays where it is.
 *
 * That is load-sensitive by construction, which matches the observed flake:
 * `back navigation returns to home` failed three times in a row on a loaded
 * host and passed on an idle one, its `toHaveURL` timing out while the address
 * never left `/builder/`.
 *
 * Waiting for the deck title bar's back arrow — which only exists on the
 * loaded branch — closes the store-sync half. `waitForLoadState("networkidle")`
 * closes the hydration half: the route's JS has been fetched and run.
 *
 * Same shape as the fix for the playtest flake (#466), which waited for a
 * seeded card rather than for the modal's frame.
 *
 * The press itself waits for the header's "New Deck" to be enabled. The server
 * HTML renders it disabled until `HeaderDeckActions` has hydrated, and
 * Playwright's `click()` waits for an enabled element, so the press can no
 * longer land before its handler exists. Before that, a click right after
 * `goto` sent no `POST /api/decks` and `waitForURL` timed out (I-01; pre-push
 * runs of 2026-11-12 and 2026-11-25).
 */
export async function openBuilder(page: Page): Promise<void> {
  await suppressOnboarding(page);
  await page.goto("/decks");
  // Strict, and a role rather than text. "New Deck" is also the default name of
  // every deck this helper creates, so once the account persists decks - which
  // it now does, since auth.setup.ts signs in as a real user - the text selector
  // resolves to the header button *and* every matching deck card. page.click
  // silently takes the first, so a run could open an existing deck, pass
  // waitForURL and its assertions, and create nothing at all.
  await page
    .getByRole("banner")
    .getByRole("button", { name: "New Deck", exact: true })
    .click();
  await page.waitForURL(/\/builder\//);
  await page
    .getByRole("link", { name: "Back to my decks" })
    .waitFor({ state: "visible" });
  await page.waitForLoadState("networkidle");
}

/**
 * Reads the page until two readings in a row agree: what slides or reflows then
 * gives where it stops.
 *
 * @param read - one reading
 * @param apart - the time between two readings, in milliseconds
 * @returns the reading that agreed with the one before it
 */
export async function settled<Reading>(
  read: () => Promise<Reading>,
  apart = 200
): Promise<Reading> {
  let last = await read();
  let tries = 0;
  await expect(async () => {
    const before = last;
    last = await read();
    tries += 1;
    // Playwright makes its first try at once: the readings are apart from the second on.
    expect(tries).toBeGreaterThan(1);
    expect<unknown>(last).toEqual(before);
  }).toPass({ intervals: [apart] });
  return last;
}

/**
 * Waits until the builder has loaded a deck: the title bar's back link exists
 * only on the loaded branch, never on "Loading deck…" (see {@link openBuilder}).
 */
export async function waitForBuilder(page: Page): Promise<void> {
  await page
    .getByRole("link", { name: "Back to my decks" })
    .waitFor({ state: "visible" });
}

/** The names of the deck's display controls, by the reader's language. */
const DECK_VIEW_WORDS = {
  en: {
    controls: "Deck view",
    layout: "Layout",
    list: "List view",
    grid: "Grid view",
    stacks: "Stacks view",
    table: "Table view",
    text: "Text view",
  },
  fr: {
    controls: "Affichage du deck",
    layout: "Affichage",
    list: "Vue liste",
    grid: "Vue grille",
    stacks: "Vue en piles",
    table: "Vue tableau",
    text: "Vue texte",
  },
} as const;

/**
 * Opens the phone's sheet of the deck's display controls (I-117): the sort, the
 * grouping, the view, "Find a card" and "Select several", from Layout in the
 * toolbar. Only below 640 px.
 *
 * @returns the open sheet
 */
export async function openDeckDisplaySheet(
  page: Page,
  locale: keyof typeof DECK_VIEW_WORDS = "en"
): Promise<Locator> {
  const { controls, layout } = DECK_VIEW_WORDS[locale];
  await page.getByRole("button", { name: layout, exact: true }).click();
  const sheet = page.getByRole("dialog", { name: controls });
  await sheet.waitFor();
  return sheet;
}

/** The words of the phone toolbar's More sheet, by the reader's language. */
const MORE_WORDS = {
  en: { more: "More", sheet: "More actions", statistics: "Statistics" },
  fr: { more: "Plus", sheet: "Plus d’actions", statistics: "Statistiques" },
} as const;

/**
 * Opens the More sheet of the builder's phone toolbar (I-37 slice 7): what a
 * player does with the deck beside editing it. Only below 768 px.
 *
 * @returns the open sheet
 */
export async function openMoreSheet(
  page: Page,
  locale: keyof typeof MORE_WORDS = "en"
): Promise<Locator> {
  const words = MORE_WORDS[locale];
  await page.getByRole("button", { name: words.more, exact: true }).click();
  const sheet = page.getByRole("dialog", { name: words.sheet });
  await sheet.waitFor();
  return sheet;
}

/** Shows the statistics on a phone, from the More sheet. */
export async function showPhoneStatistics(
  page: Page,
  locale: keyof typeof MORE_WORDS = "en"
): Promise<void> {
  const sheet = await openMoreSheet(page, locale);
  await sheet
    .getByRole("button", { name: MORE_WORDS[locale].statistics })
    .click();
  await sheet.waitFor({ state: "detached" });
}

/**
 * Shows the editor's main zone as a list, where every card is one row with
 * named controls, as a grid, as stacks, as a table, or as text. From 640 px up the buttons are in the deck's
 * own toolbar, whose name tells its "List view" button from the search panel's
 * (audit TT-11); a phone has them in a sheet, closed again here.
 */
export async function showDeckAs(
  page: Page,
  view: "list" | "grid" | "stacks" | "table" | "text",
  locale: keyof typeof DECK_VIEW_WORDS = "en"
): Promise<void> {
  const words = DECK_VIEW_WORDS[locale];
  if ((page.viewportSize()?.width ?? 1280) >= 640) {
    await page
      .getByRole("toolbar", { name: words.controls })
      .getByRole("button", { name: words[view] })
      .click();
    return;
  }
  const sheet = await openDeckDisplaySheet(page, locale);
  await sheet.getByRole("button", { name: words[view] }).click();
  await page.keyboard.press("Escape");
  await sheet.waitFor({ state: "detached" });
}

/**
 * Chooses how a deck someone else built is shown, on its public page or behind
 * its share link. The page arrives drawn by the server, so a press can land
 * before React listens to it: it is made again until the view is chosen.
 */
export async function chooseReaderView(
  page: Page,
  name: "List view" | "Card view" | "Stacks view" | "Text view"
): Promise<void> {
  const view = page
    .getByRole("group", { name: "Layout" })
    .getByRole("button", { name });
  await expect(async () => {
    await view.click();
    await expect(view).toHaveAttribute("aria-pressed", "true", {
      timeout: 1_000,
    });
  }).toPass();
}

/** Shows the main zone as a list, at any width ({@link showDeckAs}). */
export function switchToDeckListView(page: Page): Promise<void> {
  return showDeckAs(page, "list");
}

/**
 * Opens a seeded deck in the builder and shows its main zone as a list.
 *
 * @param page A page that has not navigated yet: the onboarding flag must be
 *   set before the first `goto`.
 * @param deckId A deck the Playwright user owns.
 */
export async function openDeckInListView(
  page: Page,
  deckId: string
): Promise<void> {
  await suppressOnboarding(page);
  await page.goto(`/builder/${deckId}`);
  await waitForBuilder(page);
  await switchToDeckListView(page);
}

/**
 * Reloads the builder and shows the list view. The builder remembers it, so the
 * click only makes sure. Used to check that a change survived the round trip.
 */
export async function reloadDeckIntoListView(page: Page): Promise<void> {
  await page.reload();
  await waitForBuilder(page);
  await switchToDeckListView(page);
}

/**
 * A card's row in the editor's list view, in whichever zone is open.
 *
 * The row itself has no role, so it is found through the one control every
 * zone's row carries and the search panel never does: its "Remove {name}"
 * button. Opacity alone does not hide an element from Playwright, so the
 * button counts as visible exactly when its row is rendered.
 */
export function deckCardRow(page: Page, name: string): Locator {
  return page.getByRole("button", { name: `Remove ${name}`, exact: true });
}

/**
 * Builds a syntactically valid Scryfall UUID for fixture cards.
 *
 * `addCardSchema` rejects anything that is not a UUID with a 400, so ad-hoc ids
 * like "test-card-1" silently produce an empty deck.
 *
 * @param n Index of the fixture card.
 * @returns A deterministic UUID unique to `n`.
 */
function fixtureScryfallId(n: number): string {
  return `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
}

/**
 * One card row for `POST /api/decks/:id/cards`. A field left out takes the
 * route's default (`addCardSchema`): zone "main", quantity 1, category "other".
 */
export interface DeckCardSeed {
  /** A UUID: `addCardSchema` answers 400 to anything else. */
  readonly scryfallId: string;
  readonly name: string;
  readonly manaCost?: string;
  readonly cmc?: number;
  readonly typeLine?: string;
  /** Both faces of a double-faced card, joined by ` // `. */
  readonly oracleText?: string;
  readonly colorIdentity?: readonly string[];
  readonly category?: string;
  readonly quantity?: number;
  readonly zone?: "main" | "sideboard" | "maybeboard";
  /** US dollars per copy. Left out, the row has no price (`null`). */
  readonly price?: number;
  /** Euros per copy. Left out, the row has none, as a card saved before the site kept them. */
  readonly priceEur?: number;
  readonly isCommander?: boolean;
  readonly imageUri?: string;
  /** The commander's art, which its deck's card shows on My Decks. */
  readonly artCropUri?: string;
  /** Why the row holds its printing (`PRINTING_SOURCES`); no reason recorded when left out. */
  readonly printingSource?: string;
}

/** A Commander deck to seed: its name and the card rows it holds (none when omitted). */
export interface DeckSeed {
  readonly name: string;
  readonly cards?: readonly DeckCardSeed[];
}

/**
 * How many times an idempotent call to the app, a `GET` or the teardown
 * `DELETE`, is resent after a connection reset. No other failure is retried.
 *
 * Why a call resets: Playwright gives each `request` context its own
 * keep-alive agent (playwright-core 1.65, `APIRequestContext._ensureAgent`).
 * A call made after a browser phase reuses a socket that has been idle for
 * longer than the dev server's keep-alive timeout (it answers
 * `keep-alive: timeout=5`). When the server closes that socket just as the
 * request is written on it, the call fails with `ECONNRESET` (`read
 * ECONNRESET` or `socket hang up`) although the app did nothing wrong. The gate
 * failed that way on a teardown `DELETE` at `deck-open-retry.authed.spec.ts:27`
 * on 2026-11-10 (audit TT-02), and on a `GET /api/decks/<id>` at
 * `deck-editor-zones.spec.ts:186` on 2026-11-11.
 *
 * Playwright's `maxRetries` resends on a fresh socket after `ECONNRESET` only,
 * waiting 250 ms then 500 ms (playwright-core 1.65,
 * `APIRequestContext._sendRequestWithRetries`; the `maxRetries` option of
 * `get` and `delete` at
 * https://playwright.dev/docs/api/class-apirequestcontext, read 2026-11-11). It
 * never retries an HTTP error status, and a server that is down answers
 * `ECONNREFUSED`, which still fails at once. So this adds no test retry and
 * cannot hide a broken route.
 *
 * Why only reads and deletes: after a reset the client cannot tell whether the
 * server had already handled the request. A `next dev` restart under memory
 * pressure, the other cause TT-02 names, can cut a request the server has
 * already applied. `GET` and `DELETE` are idempotent (RFC 9110 §9.2.2): a second
 * delivery leaves the server as one did, and the teardown treats the 404 it may
 * then get as success. A resent `POST` or `PATCH` could apply a write twice,
 * for example add the same card again, and the test would then assert against
 * data it never meant to create. Writes therefore keep Playwright's default of
 * no retry and fail loudly on a reset.
 *
 * Two, as TT-02 sets: the first resend covers the race; the second covers a
 * resend that meets a server still busy, as it was during the 2026-11-10
 * reset. The worst case adds 750 ms to a call.
 */
const IDEMPOTENT_MAX_RETRIES = 2;

/** Narrows a parsed JSON body to an object, so its fields can be read without a cast. */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

/**
 * Sends a `GET` to the app and resends it on a fresh socket if the connection
 * resets (see {@link IDEMPOTENT_MAX_RETRIES}). Use it for any read that
 * follows a browser phase or another idle stretch, which can leave the
 * `request` context's socket stale. A test's first call opens a fresh socket
 * and does not need it, though it does no harm there.
 *
 * The response comes back whatever its status: asserting it is the test's
 * job, and an error status is never retried.
 *
 * @param request Playwright API context bound to the app's baseURL.
 * @param path An app path, such as `/api/decks/<id>`.
 * @returns The answer to the first attempt that was not reset.
 * @throws Error when every attempt resets, and at once on any other network
 *   error, such as `ECONNREFUSED` from a server that is down.
 */
export async function getThroughApi(
  request: APIRequestContext,
  path: string
): Promise<APIResponse> {
  return request.get(path, { maxRetries: IDEMPOTENT_MAX_RETRIES });
}

/**
 * Builds `count` interchangeable one-mana green creatures named "Fixture Card 0",
 * "Fixture Card 1" and so on, for a test that needs a non-empty deck but no
 * particular card.
 *
 * @param count How many distinct cards; each is one row of quantity 1.
 * @returns The card rows, in name order.
 */
export function fixtureCards(count: number): readonly DeckCardSeed[] {
  return Array.from({ length: count }, (_, index) => ({
    scryfallId: fixtureScryfallId(index),
    name: `Fixture Card ${index}`,
    manaCost: "{1}",
    cmc: 1,
    typeLine: "Creature — Test",
    colorIdentity: ["G"],
    category: "creature",
    quantity: 1,
  }));
}

/**
 * Creates an empty deck owned by the Playwright user.
 *
 * @param request Playwright API context bound to the app's baseURL.
 * @param name The deck name shown in the builder and the deck list.
 * @param format The deck's format; a singleton one keeps one copy of a card across its zones.
 * @returns The new deck's id.
 * @throws Error when the API refuses the deck or answers without an id.
 */
export async function createDeckThroughApi(
  request: APIRequestContext,
  name: string,
  format: "commander" | "modern" = "commander"
): Promise<string> {
  const created = await request.post("/api/decks", {
    data: { name, format },
  });
  if (!created.ok()) {
    throw new Error(
      `deck create failed: ${created.status()} ${await created.text()}`
    );
  }
  const body: unknown = await created.json();
  if (!isRecord(body) || typeof body.id !== "string") {
    throw new Error("deck create response did not include an id");
  }
  return body.id;
}

/**
 * Adds card rows to a deck, then checks that the deck holds exactly that many.
 *
 * The final check exists because a silently short deck makes the failures
 * further down look like UI bugs.
 *
 * @param request Playwright API context bound to the app's baseURL.
 * @param deckId A deck the Playwright user owns.
 * @param cards The rows to add, in order.
 * @throws Error when a card is refused, or the deck then holds another number of rows.
 */
export async function addCardsThroughApi(
  request: APIRequestContext,
  deckId: string,
  cards: readonly DeckCardSeed[]
): Promise<void> {
  for (const [index, card] of cards.entries()) {
    const added = await request.post(`/api/decks/${deckId}/cards`, {
      data: card,
    });
    if (!added.ok()) {
      throw new Error(
        `add card ${index} failed: ${added.status()} ${await added.text()}`
      );
    }
  }

  const loaded = await getThroughApi(request, `/api/decks/${deckId}`);
  if (!loaded.ok()) {
    throw new Error(
      `seeded deck load failed: ${loaded.status()} ${await loaded.text()}`
    );
  }
  const deck: unknown = await loaded.json();
  const held =
    isRecord(deck) && Array.isArray(deck.cards) ? deck.cards.length : 0;
  if (held !== cards.length) {
    throw new Error(
      `seeded deck holds ${held} cards, expected ${cards.length}`
    );
  }
}

/**
 * Makes a deck public, as the builder's visibility switch does.
 *
 * @throws Error when the API refuses the change.
 */
export async function publishDeckThroughApi(
  request: APIRequestContext,
  deckId: string
): Promise<void> {
  const published = await request.patch(`/api/decks/${deckId}`, {
    data: { isPublic: true },
  });
  if (!published.ok()) {
    throw new Error(
      `publish failed: ${published.status()} ${await published.text()}`
    );
  }
}

/**
 * Names a deck's commander the way the builder does, so the commander's page
 * lists the deck once it is public. The command zone has one write path: the
 * deck PATCH refuses `commanderName`.
 *
 * @throws Error when the API refuses the change.
 */
export async function setCommanderThroughApi(
  request: APIRequestContext,
  deckId: string,
  commanderName: string
): Promise<void> {
  const seated = await request.patch(`/api/decks/${deckId}/command-zone`, {
    data: {
      removeCardIds: [],
      clearCommandSlots: [],
      addCards: [],
      commandZone: { commanderName },
    },
  });
  if (!seated.ok()) {
    throw new Error(
      `commander change failed: ${seated.status()} ${await seated.text()}`
    );
  }
}

/**
 * Opens a share link for a deck, as its owner.
 *
 * @returns the link's token
 * @throws Error when the API refuses the link or answers without a token.
 */
export async function shareDeckThroughApi(
  request: APIRequestContext,
  deckId: string
): Promise<string> {
  const created = await request.post(`/api/decks/${deckId}/share`);
  if (!created.ok()) {
    throw new Error(
      `share failed: ${created.status()} ${await created.text()}`
    );
  }
  const body: unknown = await created.json();
  if (
    !isRecord(body) ||
    typeof body.shareToken !== "string" ||
    body.shareToken === ""
  ) {
    throw new Error("share response did not include a token");
  }
  return body.shareToken;
}

/**
 * Deletes a deck after its test, resending once or twice if the connection
 * resets (see {@link IDEMPOTENT_MAX_RETRIES}).
 *
 * A 404 counts as deleted: the deck is gone, whether a reset hid the answer to
 * a first attempt the server did handle, or the test deleted the deck itself.
 *
 * @param request Playwright API context bound to the app's baseURL.
 * @param deckId The deck to delete.
 * @throws Error on any other error status, or when every attempt resets.
 */
export async function deleteDeckThroughApi(
  request: APIRequestContext,
  deckId: string
): Promise<void> {
  const deleted = await request.delete(`/api/decks/${deckId}`, {
    maxRetries: IDEMPOTENT_MAX_RETRIES,
  });
  if (deleted.ok() || deleted.status() === 404) return;
  throw new Error(
    `deck delete failed: ${deleted.status()} ${await deleted.text()}`
  );
}

/** One row for `POST /api/collection`; the route upserts by printing and finish. */
export interface CollectionCardSeed {
  /** The printing id. The collection filters match by name, so a fixture UUID works. */
  readonly scryfallId: string;
  readonly name: string;
  readonly quantity?: number;
  readonly foil?: boolean;
  /** One copy's price in US dollars; no known price when omitted. */
  readonly price?: number;
}

/**
 * Adds a card to the Playwright user's collection.
 *
 * @param request Playwright API context bound to the app's baseURL.
 * @param card The row to add; quantity 1 and non-foil when omitted.
 * @returns The id of the row the collection now holds.
 * @throws Error when the API refuses the row or answers without an id.
 */
export async function addCollectionCardThroughApi(
  request: APIRequestContext,
  card: CollectionCardSeed
): Promise<string> {
  const added = await request.post("/api/collection", { data: card });
  if (!added.ok()) {
    throw new Error(
      `collection add failed: ${added.status()} ${await added.text()}`
    );
  }
  const body: unknown = await added.json();
  if (!isRecord(body) || typeof body.id !== "string") {
    throw new Error("collection add response did not include an id");
  }
  return body.id;
}

/**
 * Deletes every collection row named in `names`, whichever finish it has.
 *
 * Rows are found by name because a test that adds a card through the dialog
 * never learns the row's id. The read and the deletes are idempotent and
 * resent on a connection reset (see {@link IDEMPOTENT_MAX_RETRIES}); a 404
 * counts as deleted.
 *
 * @param request Playwright API context bound to the app's baseURL.
 * @param names Card names to remove from the collection.
 * @throws Error when the collection cannot be read or a delete fails.
 */
export async function deleteCollectionCardsThroughApi(
  request: APIRequestContext,
  names: ReadonlySet<string>
): Promise<void> {
  if (names.size === 0) return;
  const loaded = await getThroughApi(request, "/api/collection");
  if (!loaded.ok()) {
    throw new Error(
      `collection load failed: ${loaded.status()} ${await loaded.text()}`
    );
  }
  const rows: unknown = await loaded.json();
  if (!Array.isArray(rows))
    throw new Error("collection response was not a list");
  for (const row of rows) {
    if (
      !isRecord(row) ||
      typeof row.id !== "string" ||
      typeof row.name !== "string"
    )
      continue;
    if (!names.has(row.name)) continue;
    const deleted = await request.delete(`/api/collection/${row.id}`, {
      maxRetries: IDEMPOTENT_MAX_RETRIES,
    });
    if (!deleted.ok() && deleted.status() !== 404) {
      throw new Error(
        `collection delete of ${row.name} failed: ${deleted.status()} ${await deleted.text()}`
      );
    }
  }
}

/**
 * A public deck plus the profile slug of the Playwright user who owns it.
 */
export interface PublicDeckFixture {
  readonly deckId: string;
  readonly username: string;
  readonly deckName: string;
}

/**
 * Seed a public deck owned by the Playwright user, via the app's own API.
 *
 * The e2e Postgres volume is wiped between runs, so nothing exists up front.
 * Write requests work because `PLAYWRIGHT_TEST=1` bypasses auth **server-side**
 * — the same reason browser-side authenticated flows do not work here. Public
 * deck and profile pages need no session at all, so they are readable from a
 * plain anonymous page context afterwards.
 *
 * @param request Playwright API context bound to the app's baseURL.
 * @param username Profile slug to claim; must be unique per test file.
 * @returns The seeded deck id, owner slug, and deck name.
 */
export async function seedPublicDeck(
  request: APIRequestContext,
  username: string
): Promise<PublicDeckFixture> {
  const claimed = await request.patch("/api/user/username", {
    data: { username },
  });
  if (!claimed.ok()) {
    throw new Error(
      `username claim failed: ${claimed.status()} ${await claimed.text()}`
    );
  }

  const deckName = `Public Deck ${username}`;
  const created = await request.post("/api/decks", {
    data: { name: deckName, format: "commander", targetBracket: 3 },
  });
  if (!created.ok()) {
    throw new Error(
      `deck create failed: ${created.status()} ${await created.text()}`
    );
  }
  const deck = (await created.json()) as { id: string };

  await publishDeckThroughApi(request, deck.id);

  return { deckId: deck.id, username: username.toLowerCase(), deckName };
}
