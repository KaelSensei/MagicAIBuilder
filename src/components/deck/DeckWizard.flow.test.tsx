/**
 * Characterization of the AI deck wizard from the player's side (P1-19).
 *
 * Deck building context. The wizard (`DeckWizard.tsx`) asks six questions, sends them to
 * `POST /api/ai/build`, reads the NDJSON stream, then saves the deck itself through the real deck
 * store: it creates an empty deck, resolves the commander on Scryfall, looks the cards up on
 * Scryfall in batches and adds them one request at a time. No module is mocked: the store, the
 * build hook and the Scryfall client run for real, and MSW answers every request at the network
 * boundary. Scryfall's answers are recorded (`@/lib/scryfall/fixtures/deck-wizard-v1`); the
 * app's own routes answer with the fields of their real responses that the client reads.
 *
 * These tests pin what the wizard does today, including what B2-33 and B2-34 will change:
 * the bracket and budget the player picked never reach the deck, and the deck is saved with one
 * request per card instead of the atomic `POST /api/decks` with `cards`. The store's own mapper
 * builds each deck card, so a double-faced card keeps its faces, cost and text and a creature its
 * power and toughness. Tests that pin a behaviour still to change say "currently"
 * and name the row that will flip them. The split of this file (DB-44, DB-46) must keep them
 * green unchanged.
 *
 * A deck the server cannot create is no longer pinned: the wizard keeps the built deck, says it
 * could not be saved, and "Try saving again" creates it without a new build (wizard-save-retry).
 * Nor is a deck the wizard created but could not finish (I-02): after a failed card lookup, or a
 * step that throws once the deck exists, it says so in an alert, with the count of copies not
 * added when known and the build's corrections under it, and offers only "Open the deck". A
 * commander the store could not save still opens the deck in silence; that stays pinned below.
 * A card the server refused (I-01 slice 5) is taken back off the deck and counted with the copies
 * not added, so the deck ends as unfinished, with no toast for the card. A save left running when
 * the player reopens the wizard ends without a word: its deck stays stored, but its notice, its
 * hold, its import count and a refusal of its cards never reach the new build's screen, it opens
 * no deck, and it writes no more card into any deck, the new build's included (I-02, #1984's QA).
 * A build the validator rejected shows the verdict panel with each rule in the player's language,
 * creates no deck, and offers "Try again", which returns to the plan with the answers kept
 * (I-02 slice 3).
 */
import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { MotionGlobalConfig } from "framer-motion";
import { delay, http, HttpResponse } from "msw";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { z } from "zod";
import type { BuildEvent, DeckCorrection } from "@/app/api/ai/build/types";
import type { BuildStep } from "@/lib/ai/build-step";
import type { ModelCallIdentity } from "@/lib/ai/reproduction-statement";
import { aiCallDenialBody } from "@/lib/ai/usage/denial";
import { useToastStore } from "@/hooks/useToast";
import { useDeckStore } from "@/lib/deck/store";
import { toastText } from "@/test/toast-text";
import type { DeckCard } from "@/lib/deck/types";
import { logger } from "@/lib/logger";
import { printingRuleWasSaved } from "@/lib/printing/ask-printing-rule";
import {
  NAMED_NOT_FOUND_RECORDED,
  TALR_AUTOCOMPLETE_RECORDED,
  TALRAND_NAMED_RECORDED,
  WIZARD_COLLECTION_RECORDED,
  WIZARD_COLLECTION_RECORDED_REQUEST,
} from "@/lib/scryfall/fixtures/deck-wizard-v1";
import type {
  ScryfallCard,
  ScryfallCollectionResponse,
} from "@/lib/scryfall/types";
import type { TestLocale } from "@/test/intl-catalogs";
import { aDeck } from "@/test/builders/deck";
import { setupMsw } from "@/test/msw";
import { noPrintingRule } from "@/test/no-printing-rule";
import { renderWithProviders } from "@/test/render";
import { DeckWizard } from "./DeckWizard";

const SCRYFALL = "https://api.scryfall.com";
const BUILD_URL = "/api/ai/build";
/** The id the deck API gives the deck the wizard creates. */
const DECK_ID = "deck-ai-1";
const TALRAND = TALRAND_NAMED_RECORDED.name;

type CardEvent = Extract<BuildEvent, { type: "card" }>;

/**
 * The cards a mono-blue Control build streams once the route's card-data check passed, in the
 * shape of `streamDeck` (`src/app/api/ai/build/route.ts`). Names are front-face names, as
 * `scryfallCollectionLookupName` sends them. "counter" is not a deck category.
 */
const STREAMED_CARDS: readonly CardEvent[] = [
  { type: "card", name: "Sol Ring", category: "ramp", quantity: 1 },
  { type: "card", name: "Island", category: "land", quantity: 30 },
  { type: "card", name: "Solemn Simulacrum", category: "ramp", quantity: 1 },
  { type: "card", name: "Sea Gate Restoration", category: "draw", quantity: 1 },
  { type: "card", name: "Counterspell", category: "counter", quantity: 1 },
];

/**
 * Each status event as the route sends it (`statusEvent`, `src/app/api/ai/build/status-event.ts`):
 * its step, and the English line a client loaded before steps existed reads instead.
 */
const STATUS_EVENTS = {
  thinking: { type: "status", step: "thinking", message: "Thinking…" },
  consulting: {
    type: "status",
    step: "consulting",
    message: "Consulting the AI oracle…",
  },
  building: {
    type: "status",
    step: "building",
    message: "Building card list…",
  },
} as const satisfies Readonly<Record<BuildStep, BuildEvent>>;

/** Any of the English lines the route sends in a status event's `message`. */
const SERVER_STATUS_LINE =
  /Thinking…|Consulting the AI oracle…|Building card list…/;

interface StreamShape {
  readonly commander?: string;
  readonly cards?: readonly CardEvent[];
  readonly source?: "ai" | "demo";
  readonly corrections?: readonly DeckCorrection[];
}

/** The events of one build, from the first status line to "done". */
function buildEvents({
  commander = TALRAND,
  cards = STREAMED_CARDS,
  source = "ai",
  corrections = [],
}: StreamShape = {}): readonly BuildEvent[] {
  const totalCards = cards.reduce((sum, card) => sum + card.quantity, 0);
  return [
    STATUS_EVENTS.thinking,
    { type: "commander", name: commander },
    STATUS_EVENTS.building,
    ...cards,
    { type: "done", totalCards, source, corrections },
  ];
}

type RejectedEvent = Extract<BuildEvent, { type: "rejected" }>;

/** The call a build on Anthropic names on its last event (I-02 3.1). */
const ANTHROPIC_CALL: ModelCallIdentity = {
  provider: "Anthropic",
  model: "claude-haiku-4-5",
  sampled: true,
};

/**
 * The events of a build the validator refused, as the route sends them: its status lines, then the
 * rejected event with `rules` and, when given, the call that produced the list; no card and no
 * "done".
 */
function rejectedBuildEvents(
  rules: RejectedEvent["rules"],
  reproduction?: RejectedEvent["reproduction"]
): readonly BuildEvent[] {
  return [
    STATUS_EVENTS.thinking,
    STATUS_EVENTS.consulting,
    { type: "rejected", rules, reproduction },
  ];
}

/** An NDJSON response, one event per line, as the build route sends it. */
function ndjson(events: readonly BuildEvent[]): HttpResponse<string> {
  return new HttpResponse(
    events.map((event) => `${JSON.stringify(event)}\n`).join(""),
    {
      headers: { "Content-Type": "application/x-ndjson" },
    }
  );
}

/**
 * A build response that sends `events`, then breaks while the wizard reads it, as when the
 * connection drops after the route answered: the body's reader rejects with the `TypeError` a
 * browser gives a network error mid-body.
 *
 * It is a plain `Response`, not an MSW handler: MSW serves a mocked body through an emulated
 * socket and closes that socket when the body errors, which undici reads as the end of the
 * body, so the reader never rejects (`@mswjs/interceptors` 0.45.12, the mocked-response writer
 * in `lib/node/source-*.js`, read 2026-11-26).
 */
function ndjsonThenDropped(events: readonly BuildEvent[]): Response {
  const lines = events.map((event) => `${JSON.stringify(event)}\n`).join("");
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(new TextEncoder().encode(lines));
    },
    // Asked for more once the sent lines are read: the connection is gone.
    pull(controller) {
      controller.error(new TypeError("network error"));
    },
  });
  return new Response(body, {
    headers: { "Content-Type": "application/x-ndjson" },
  });
}

/**
 * The recorded collection answer, keyed by the name each card was asked for. Scryfall answers
 * in request order and skips the names it lists in `not_found`.
 */
const RECORDED_CARD_BY_ASKED_NAME: ReadonlyMap<string, ScryfallCard> = (() => {
  const notFound = new Set(
    WIZARD_COLLECTION_RECORDED.not_found.map((id) => id.name)
  );
  const askedAndFound = WIZARD_COLLECTION_RECORDED_REQUEST.flatMap((id) =>
    id.name !== undefined && !notFound.has(id.name) ? [id.name] : []
  );
  return new Map(
    askedAndFound.flatMap((name, index) => {
      const card = WIZARD_COLLECTION_RECORDED.data[index];
      return card ? [[name, card] as const] : [];
    })
  );
})();

/** Scryfall's collection answer for `names`, built from the recording; unknown names are not found. */
function collectionAnswer(
  names: readonly string[]
): ScryfallCollectionResponse {
  return {
    object: "list",
    not_found: names
      .filter((name) => !RECORDED_CARD_BY_ASKED_NAME.has(name))
      .map((name) => ({ name })),
    data: names.flatMap((name) => {
      const card = RECORDED_CARD_BY_ASKED_NAME.get(name);
      return card ? [card] : [];
    }),
  };
}

function recordedCard(askedName: string): ScryfallCard {
  const card = RECORDED_CARD_BY_ASKED_NAME.get(askedName);
  if (!card) throw new Error(`No recorded Scryfall card for ${askedName}`);
  return card;
}

const CollectionBody = z.object({
  identifiers: z.array(z.object({ name: z.string() })),
});
const NamedBody = z.object({ name: z.string() }).passthrough();
const CardBody = z.object({ name: z.string() }).passthrough();
const CommandZoneBody = z.object({
  addCards: z.array(CardBody),
  commandZone: z.record(z.string(), z.unknown()),
});

/** What each endpoint received during the current test, in order. */
let sent: string[] = [];
let buildBodies: unknown[] = [];
let deckBodies: unknown[] = [];
let patchBodies: unknown[] = [];
let cardBodies: z.infer<typeof CardBody>[] = [];
let collectionNames: string[][] = [];
let autocompleteQueries: string[] = [];
let cardsInFlight = 0;
let mostCardsInFlight = 0;

/**
 * The row `POST /api/decks` answers for a new deck; the route defaults a missing targetBracket to
 * 3 and budget to null (`createDeckFieldsSchema`).
 */
function storedDeckRow(id: string, body: z.infer<typeof NamedBody>) {
  return {
    id,
    name: body.name,
    targetBracket: 3,
    budget: null,
    isAIGenerated: body.isAIGenerated === true,
    createdAt: "2026-11-11T12:00:00.000Z",
    updatedAt: "2026-11-11T12:00:00.000Z",
    cards: [],
  };
}

/** "METHOD path" for the app's routes, "METHOD scryfall path" for Scryfall. */
function describeRequest(request: Request): string {
  const url = new URL(request.url);
  const where =
    url.origin === SCRYFALL ? `scryfall ${url.pathname}` : url.pathname;
  return `${request.method} ${where}`;
}

const handlers = [
  http.post(BUILD_URL, async ({ request }) => {
    const body: unknown = await request.json();
    buildBodies.push(body);
    return ndjson(buildEvents());
  }),
  http.get(`${SCRYFALL}/cards/autocomplete`, ({ request }) => {
    autocompleteQueries.push(new URL(request.url).searchParams.get("q") ?? "");
    return HttpResponse.json(TALR_AUTOCOMPLETE_RECORDED);
  }),
  http.get(`${SCRYFALL}/cards/named`, ({ request }) =>
    new URL(request.url).searchParams.get("fuzzy") === TALRAND
      ? HttpResponse.json(TALRAND_NAMED_RECORDED)
      : HttpResponse.json(NAMED_NOT_FOUND_RECORDED, { status: 404 })
  ),
  http.post(`${SCRYFALL}/cards/collection`, async ({ request }) => {
    const names = CollectionBody.parse(await request.json()).identifiers.map(
      (id) => id.name
    );
    collectionNames.push(names);
    return HttpResponse.json(collectionAnswer(names));
  }),
  http.post("/api/decks", async ({ request }) => {
    const body = NamedBody.parse(await request.json());
    deckBodies.push(body);
    return HttpResponse.json(storedDeckRow(DECK_ID, body), { status: 201 });
  }),
  http.patch("/api/decks/:id", async ({ request, params }) => {
    const patch = z.record(z.string(), z.unknown()).parse(await request.json());
    patchBodies.push(patch);
    return HttpResponse.json({ id: params.id, ...patch });
  }),
  // The commander goes through the one-request command-zone route: its deck
  // fields land in `patchBodies` and its row in `cardBodies`, as before.
  http.patch("/api/decks/:id/command-zone", async ({ request, params }) => {
    const change = CommandZoneBody.parse(await request.json());
    patchBodies.push(change.commandZone);
    cardBodies.push(...change.addCards);
    return HttpResponse.json({
      cards: change.addCards.map((card, index) => ({
        ...card,
        id: `command-row-${index + 1}`,
        deckId: params.id,
        notes: null,
      })),
      version: 1,
    });
  }),
  // A short pause per card lets overlapping requests show up in `mostCardsInFlight`.
  http.post("/api/decks/:id/cards", async ({ request, params }) => {
    const body = CardBody.parse(await request.json());
    cardBodies.push(body);
    cardsInFlight += 1;
    mostCardsInFlight = Math.max(mostCardsInFlight, cardsInFlight);
    await delay(5);
    cardsInFlight -= 1;
    return HttpResponse.json(
      {
        ...body,
        id: `row-${cardBodies.length}`,
        deckId: params.id,
        notes: null,
      },
      { status: 201 }
    );
  }),
];

const onComplete = vi.fn<(deckId: string) => void>();
const onClose = vi.fn<() => void>();

/** The rendered wizard, so a test can close and reopen it as the decks page does. */
let renderedWizard: ReturnType<typeof renderWithProviders> | null = null;

function renderWizard(locale: TestLocale = "en"): void {
  renderedWizard = renderWithProviders(
    <DeckWizard open onClose={onClose} onComplete={onComplete} />,
    { locale }
  );
}

/** Closes the wizard and opens it again, still mounted, as the decks page does for a new build. */
async function reopenWizard(): Promise<void> {
  renderedWizard?.rerender(
    <DeckWizard open={false} onClose={onClose} onComplete={onComplete} />
  );
  renderedWizard?.rerender(
    <DeckWizard open onClose={onClose} onComplete={onComplete} />
  );
  await screen.findByRole("heading", { name: HEADINGS.budget });
}

const HEADINGS = {
  budget: "What's your budget?",
  colors: "Choose your colors",
  strategy: "What kind of deck?",
  bracket: "Power level?",
  commander: "Do you have a commander in mind?",
  plan: "Review your deck plan",
} as const;

function continueButton(): HTMLElement {
  return screen.getByRole("button", { name: "Continue" });
}

async function continueTo(heading: string): Promise<void> {
  fireEvent.click(continueButton());
  await screen.findByRole("heading", { name: heading });
}

interface Answers {
  readonly budget: RegExp;
  readonly colors: readonly string[];
  readonly strategy: RegExp;
  readonly bracket: RegExp;
}

const CONTROL_BRACKET_3: Answers = {
  budget: /^Budget/,
  colors: ["Blue"],
  strategy: /Control/,
  bracket: /Bracket 3: Clash/,
};

/** Answers the first four steps and stops on the commander step. */
async function answerUpToCommander(
  answers: Answers = CONTROL_BRACKET_3
): Promise<void> {
  renderWizard();
  await screen.findByRole("heading", { name: HEADINGS.budget });
  await answerOpenWizardUpToCommander(answers);
}

/** From the budget step of the open wizard, answers the first four steps. */
async function answerOpenWizardUpToCommander(answers: Answers): Promise<void> {
  fireEvent.click(screen.getByRole("button", { name: answers.budget }));
  await continueTo(HEADINGS.colors);
  for (const color of answers.colors)
    fireEvent.click(screen.getByRole("button", { name: color }));
  await continueTo(HEADINGS.strategy);
  fireEvent.click(screen.getByRole("button", { name: answers.strategy }));
  await continueTo(HEADINGS.bracket);
  fireEvent.click(screen.getByRole("button", { name: answers.bracket }));
  await continueTo(HEADINGS.commander);
}

/** Answers every step, lets the AI choose the commander, and stops on the plan. */
async function answerUpToPlan(answers?: Answers): Promise<void> {
  await answerUpToCommander(answers);
  fireEvent.click(
    screen.getByRole("button", { name: "Skip and let the AI choose" })
  );
  await screen.findByRole("heading", { name: HEADINGS.plan });
}

function generate(): void {
  fireEvent.click(screen.getByRole("button", { name: "Generate Deck" }));
}

/** Walks to the plan, forgets the requests sent so far, and generates. */
async function generateDeck(answers?: Answers): Promise<void> {
  await answerUpToPlan(answers);
  sent = [];
  generate();
}

/** Clicks a choice of the French wizard, then "Continuer". */
async function chooseInFrench(choice: string | RegExp): Promise<void> {
  fireEvent.click(await screen.findByRole("button", { name: choice }));
  fireEvent.click(screen.getByRole("button", { name: "Continuer" }));
}

/** Builds a mono-blue Control deck at bracket 3 in the French wizard, the AI choosing the commander. */
async function generateDeckInFrench(): Promise<void> {
  renderWizard("fr");
  await chooseInFrench("Budget Aucune carte à plus de 50 $");
  await chooseInFrench("Bleu");
  await chooseInFrench(/Contrôle Contrer et contrôler/);
  await chooseInFrench(/Affrontement \(bracket 3\)/);
  fireEvent.click(
    await screen.findByRole("button", {
      name: "Passer et laisser l’IA choisir",
    })
  );
  await screen.findByRole("heading", { name: "Vérifiez le plan du deck" });
  fireEvent.click(screen.getByRole("button", { name: "Générer le deck" }));
}

async function waitForDeckOpened(): Promise<void> {
  const open = await screen.findByRole("button", {
    name: /^(Open the deck|Ouvrir le deck)$/,
  });
  fireEvent.click(open);
  await waitFor(() => expect(onComplete).toHaveBeenCalledWith(DECK_ID));
}

function storedDeckCards(): readonly DeckCard[] {
  return useDeckStore.getState().decks[DECK_ID]?.cards ?? [];
}

function storedCard(name: string): DeckCard | undefined {
  return storedDeckCards().find((card) => card.name === name);
}

function cardBody(name: string): z.infer<typeof CardBody> | undefined {
  return cardBodies.find((body) => body.name === name);
}

const DECK_NOT_SAVED =
  "Your deck was built, but it could not be saved. The build is kept: try saving it again.";
/** What a build the server failed, or whose stream broke, says (`wizard.buildFailed`). */
const BUILD_FAILED = "The AI could not build your deck. Try again.";
/** What a build request that got no answer says (`wizard.buildUnreachable`). */
const BUILD_UNREACHABLE =
  "The server could not be reached to build the deck. Check your connection and try again.";
const TRY_SAVING_AGAIN = "Try saving again";
/** What a created deck says when a step failed before any copy was counted (`wizard.deckNotFinished`). */
const DECK_NOT_FINISHED =
  "Your deck was created, but some of it could not be added. Open it to finish it.";
/** What a created deck says when the import counted the copies it could not add (`wizard.deckNotFinishedCards`). */
function deckNotFinishedWithout(copies: number): string {
  return `Your deck was created, but ${copies} cards could not be added. Open it to finish it.`;
}
/** `wizard.deckNotFinishedCards` when a single copy could not be added. */
const DECK_NOT_FINISHED_WITHOUT_ONE_CARD =
  "Your deck was created, but 1 card could not be added. Open it to finish it.";

/** The toasts raised so far, as the English words the player reads. */
function toastMessages(): readonly string[] {
  return useToastStore
    .getState()
    .toasts.map((toast) => toastText(toast.message));
}
/** The copies `STREAMED_CARDS` holds: 30 Islands and four single cards. */
const STREAMED_COPIES = 34;
const OPEN_THE_DECK = "Open the deck";
/** A correction the server's card-data check makes to a build: a banned card taken out. */
const MANA_CRYPT_REMOVED: DeckCorrection = {
  action: "removed",
  name: "Mana Crypt",
  quantity: 1,
  reason: "banned",
};

/**
 * Names Scryfall's recording does not hold, streamed after `STREAMED_CARDS` so the list needs a
 * second lookup batch: the first 70 share the first batch of 75 names, the last five fill the
 * second.
 */
const UNRECORDED_CARDS: readonly CardEvent[] = Array.from(
  { length: 75 },
  (_, index) => ({
    type: "card",
    name: `Unrecorded Card ${index + 1}`,
    category: "other",
    quantity: 1,
  })
);

describe("DeckWizard flow (characterization)", () => {
  const server = setupMsw(noPrintingRule, ...handlers);

  /** Scryfall fails the collection lookup of every batch, or only of the batch that asks for `batchWith`. */
  function failCardLookups(
    options: { readonly batchWith?: string } = {}
  ): void {
    server.use(
      http.post(`${SCRYFALL}/cards/collection`, async ({ request }) => {
        const names = CollectionBody.parse(
          await request.json()
        ).identifiers.map((id) => id.name);
        const { batchWith } = options;
        if (batchWith === undefined || names.includes(batchWith)) {
          return new HttpResponse(null, { status: 503 });
        }
        return HttpResponse.json(collectionAnswer(names));
      })
    );
  }
  /**
   * The store fails to open the deck it has just created. No answer of the deck API can do it:
   * `setActiveDeck` already holds the new deck and sends no request (`store.ts`), so this stands
   * for an error thrown inside the app.
   */
  function failOpeningTheCreatedDeck(error: Error): void {
    useDeckStore.setState({ setActiveDeck: () => Promise.reject(error) });
  }

  /** The deck API refuses to create the deck, every time or only for the first request. */
  function failDeckCreation(options: { readonly once?: boolean } = {}): void {
    server.use(
      http.post(
        "/api/decks",
        () =>
          HttpResponse.json({ error: "Database unavailable" }, { status: 500 }),
        options
      )
    );
  }
  /**
   * Serves deck creates as the route does (`createOnce` in `POST /api/decks`): a request whose
   * `Idempotency-Key` already created a deck answers that deck instead of storing a second one.
   * With `loseFirstAnswer`, the first create is stored but its answer never reaches the browser,
   * as on a dropped connection.
   *
   * @returns the ids of the decks the server stores, in order, filled as requests arrive
   */
  function serveDeckCreatesAsTheRoute(
    options: { readonly loseFirstAnswer?: boolean } = {}
  ): readonly string[] {
    const storedIds: string[] = [];
    const idByKey = new Map<string, string>();
    server.use(
      http.post("/api/decks", async ({ request }) => {
        const body = NamedBody.parse(await request.json());
        const key = request.headers.get("Idempotency-Key");
        const earlierId = key === null ? undefined : idByKey.get(key);
        if (earlierId !== undefined) {
          return HttpResponse.json(storedDeckRow(earlierId, body));
        }
        const id = `deck-ai-${storedIds.length + 1}`;
        storedIds.push(id);
        if (key !== null) idByKey.set(key, id);
        if (options.loseFirstAnswer === true && storedIds.length === 1) {
          return HttpResponse.error();
        }
        return HttpResponse.json(storedDeckRow(id, body), { status: 201 });
      })
    );
    return storedIds;
  }
  interface HeldRequest {
    /** Settles once the request reached the server. */
    readonly asked: Promise<void>;
    /** Sends the held request's answer. */
    readonly answer: (response: Response) => void;
  }

  /** Holds the next request `method` `path` receives until the test answers it. */
  function holdNext(method: "get" | "post", path: string): HeldRequest {
    const asked = Promise.withResolvers<void>();
    const held = Promise.withResolvers<Response>();
    server.use(
      http[method](
        path,
        () => {
          asked.resolve();
          return held.promise;
        },
        { once: true }
      )
    );
    return { asked: asked.promise, answer: held.resolve };
  }

  server.events.on("request:start", ({ request }) => {
    sent.push(describeRequest(request));
  });

  beforeAll(() => {
    // The step transitions animate; the steps and requests are what is pinned.
    MotionGlobalConfig.skipAnimations = true;
  });

  afterAll(() => {
    MotionGlobalConfig.skipAnimations = false;
  });

  beforeEach(() => {
    localStorage.clear();
    useDeckStore.setState(useDeckStore.getInitialState(), true);
    useToastStore.setState({ toasts: [] });
    renderedWizard = null;
    sent = [];
    buildBodies = [];
    deckBodies = [];
    patchBodies = [];
    cardBodies = [];
    collectionNames = [];
    autocompleteQueries = [];
    cardsInFlight = 0;
    mostCardsInFlight = 0;
    onComplete.mockReset();
    onClose.mockReset();
    vi.spyOn(logger, "error").mockImplementation(() => undefined);
    vi.spyOn(logger, "warn").mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("serves the recorded collection request with the recorded answer", () => {
    const names = WIZARD_COLLECTION_RECORDED_REQUEST.flatMap((id) =>
      id.name ? [id.name] : []
    );

    expect(collectionAnswer(names)).toEqual(WIZARD_COLLECTION_RECORDED);
  });

  describe("the steps", () => {
    it("asks budget, colours, strategy, bracket, commander and plan, and enables Continue once a step is answered", async () => {
      renderWizard();

      await screen.findByRole("heading", { name: HEADINGS.budget });
      expect(continueButton()).toBeDisabled();
      fireEvent.click(screen.getByRole("button", { name: /^No Limit/ }));
      expect(continueButton()).toBeEnabled();

      await continueTo(HEADINGS.colors);
      expect(continueButton()).toBeDisabled();
      fireEvent.click(screen.getByRole("button", { name: "Blue" }));
      expect(continueButton()).toBeEnabled();
      fireEvent.click(screen.getByRole("button", { name: "Blue" }));
      expect(continueButton()).toBeDisabled();
      fireEvent.click(screen.getByRole("button", { name: "Blue" }));

      await continueTo(HEADINGS.strategy);
      expect(continueButton()).toBeDisabled();
      fireEvent.click(screen.getByRole("button", { name: /Combo/ }));

      await continueTo(HEADINGS.bracket);
      expect(continueButton()).toBeDisabled();
      fireEvent.click(
        screen.getByRole("button", { name: /Bracket 5: Unlimited/ })
      );

      await continueTo(HEADINGS.commander);
      // The commander is optional: Continue is enabled with nothing chosen.
      expect(continueButton()).toBeEnabled();

      await continueTo(HEADINGS.plan);
      expect(screen.queryByRole("button", { name: "Continue" })).toBeNull();
      expect(
        screen.getByRole("button", { name: "Generate Deck" })
      ).toBeEnabled();
      expect(sent).toEqual([]);
    });

    it("keeps the answers when the player steps back", async () => {
      renderWizard();
      await screen.findByRole("heading", { name: HEADINGS.budget });
      fireEvent.click(screen.getByRole("button", { name: /^Moderate/ }));
      await continueTo(HEADINGS.colors);
      fireEvent.click(screen.getByRole("button", { name: "Green" }));
      await continueTo(HEADINGS.strategy);

      fireEvent.click(screen.getByRole("button", { name: "Back" }));
      await screen.findByRole("heading", { name: HEADINGS.colors });
      expect(continueButton()).toBeEnabled();

      fireEvent.click(screen.getByRole("button", { name: "Back" }));
      await screen.findByRole("heading", { name: HEADINGS.budget });
      expect(continueButton()).toBeEnabled();
    });

    it("asks Scryfall for suggestions once, for the last text typed, and shows the first eight", async () => {
      await answerUpToCommander();
      const search = screen.getByPlaceholderText("Search for a commander…");

      for (const text of ["T", "Ta", "Tal", "Talr"])
        fireEvent.change(search, { target: { value: text } });

      await screen.findByRole("button", { name: TALRAND });
      expect(autocompleteQueries).toEqual(["Talr"]);
      const shown = TALR_AUTOCOMPLETE_RECORDED.data.slice(0, 8);
      for (const name of shown)
        expect(screen.getByRole("button", { name })).toBeInTheDocument();
      expect(
        screen.queryByRole("button", {
          name: TALR_AUTOCOMPLETE_RECORDED.data[8],
        })
      ).toBeNull();
    });

    it("previews the chosen commander from Scryfall's fuzzy match", async () => {
      await answerUpToCommander();
      fireEvent.change(screen.getByPlaceholderText("Search for a commander…"), {
        target: { value: "Talr" },
      });
      fireEvent.click(await screen.findByRole("button", { name: TALRAND }));

      expect(
        await screen.findByText(TALRAND_NAMED_RECORDED.type_line)
      ).toBeInTheDocument();
      expect(screen.getByRole("img", { name: TALRAND })).toBeInTheDocument();
      expect(sent).toEqual([
        "GET scryfall /cards/autocomplete",
        "GET scryfall /cards/named",
      ]);
    });

    it("sends the answers as the build request, the chosen commander by its English name", async () => {
      await answerUpToCommander({
        budget: /^Budget/,
        colors: ["Blue"],
        strategy: /Control/,
        bracket: /Bracket 1: Exhibition/,
      });
      fireEvent.change(screen.getByPlaceholderText("Search for a commander…"), {
        target: { value: "Talr" },
      });
      fireEvent.click(await screen.findByRole("button", { name: TALRAND }));
      await screen.findByText(TALRAND_NAMED_RECORDED.type_line);
      await continueTo(HEADINGS.plan);

      generate();

      await waitForDeckOpened();
      expect(buildBodies).toEqual([
        {
          budget: 50,
          colors: ["U"],
          strategy: "Control",
          bracket: 1,
          commanderName: TALRAND,
        },
      ]);
    });

    it("sends no budget and no commander after No Limit and Skip, and the colours in the order clicked", async () => {
      await generateDeck({
        budget: /^No Limit/,
        colors: ["Blue", "White"],
        strategy: /Voltron/,
        bracket: /Bracket 4: High-Power/,
      });

      await waitForDeckOpened();
      expect(buildBodies).toEqual([
        {
          budget: null,
          colors: ["U", "W"],
          strategy: "Voltron",
          bracket: 4,
          commanderName: null,
        },
      ]);
    });
  });

  describe("saving the built deck", () => {
    it("currently saves the deck with one request per card, one at a time, after an empty create (pinned; see B2-33)", async () => {
      await generateDeck();

      await waitForDeckOpened();
      // Five fixed requests plus one per distinct card: a 99-card deck of about
      // sixty distinct cards costs about 65 round trips, all sequential.
      expect(sent).toEqual([
        "POST /api/ai/build",
        "POST /api/decks",
        "GET scryfall /cards/named",
        "PATCH /api/decks/deck-ai-1/command-zone",
        "POST scryfall /cards/collection",
        ...STREAMED_CARDS.map(() => "POST /api/decks/deck-ai-1/cards"),
      ]);
      expect(mostCardsInFlight).toBe(1);
      expect(onComplete).toHaveBeenCalledTimes(1);
    });

    it("currently creates the deck without the bracket and budget the player picked (pinned; see B2-33)", async () => {
      await generateDeck({
        budget: /^Budget/,
        colors: ["Blue"],
        strategy: /Control/,
        bracket: /Bracket 1: Exhibition/,
      });

      await waitForDeckOpened();
      expect(deckBodies).toEqual([
        { name: "AI Deck (Control)", isAIGenerated: true },
      ]);
      const deck = useDeckStore.getState().decks[DECK_ID];
      expect(deck?.targetBracket).toBe(3);
      expect(deck?.budget).toBeNull();
      expect(deck?.isAIGenerated).toBe(true);
    });

    it("sets the streamed commander from Scryfall's fuzzy match before adding the cards", async () => {
      await generateDeck();

      await waitForDeckOpened();
      expect(patchBodies).toEqual([
        {
          commanderId: TALRAND_NAMED_RECORDED.id,
          commanderName: TALRAND,
          pairingType: "none",
        },
      ]);
      expect(cardBodies[0]).toMatchObject({
        scryfallId: TALRAND_NAMED_RECORDED.id,
        name: TALRAND,
        category: "commander",
        isCommander: true,
        quantity: 1,
      });
      expect(useDeckStore.getState().decks[DECK_ID]?.commander?.name).toBe(
        TALRAND
      );
    });

    it("gives the commander and the cards the printing of the player's rule, and says so (I-57 slice 5)", async () => {
      const asked: unknown[] = [];
      const ruledRow = (name: string) => ({
        scryfallId: `${name} by rule`,
        imageUri: "",
        artCropUri: "",
        price: 1,
        printingSource: "rule",
      });
      server.use(
        http.post("/api/printings/resolve", async ({ request }) => {
          asked.push(await request.json());
          return HttpResponse.json({
            hasRule: true,
            printings: [TALRAND, "Island"].map((name) => ({
              name,
              columns: ruledRow(name),
            })),
          });
        })
      );
      printingRuleWasSaved();
      await generateDeck();

      expect(
        await screen.findByText("31 cards: chosen by your printing rule.")
      ).toBeInTheDocument();
      expect(asked).toHaveLength(2);
      expect(patchBodies[0]).toMatchObject({
        commanderId: `${TALRAND} by rule`,
      });
      expect(cardBodies[0]).toMatchObject({
        name: TALRAND,
        ...ruledRow(TALRAND),
      });
      expect(cardBody("Island")).toMatchObject(ruledRow("Island"));
      await waitForDeckOpened();
    });

    /** Answers the rule's request with these prices; a card left out keeps its usual printing. */
    function ruleGives(prices: Readonly<Record<string, number | null>>): void {
      server.use(
        http.post("/api/printings/resolve", () =>
          HttpResponse.json({
            hasRule: true,
            printings: Object.entries(prices).map(([name, price]) => ({
              name,
              columns: {
                scryfallId: `${name} by rule`,
                imageUri: "",
                artCropUri: "",
                price,
                printingSource: "rule",
              },
            })),
          })
        )
      );
      printingRuleWasSaved();
    }

    it("checks the limit against the printing the rule gives, not the usual one (I-57 slice 7)", async () => {
      ruleGives({ [TALRAND]: 1, Counterspell: 80, "Sol Ring": null });
      await generateDeck();

      expect(
        await screen.findByText("Your limit: $50.00 per card")
      ).toBeInTheDocument();
      expect(
        screen.getByText(
          "1 card costs more in the printing you get: Counterspell ($80.00)."
        )
      ).toBeInTheDocument();
      // Island has no price in the recording, in its usual printing.
      expect(
        screen.getByText(
          "2 cards have no known price, so your limit could not be checked: Sol Ring, Island."
        )
      ).toBeInTheDocument();
      await waitForDeckOpened();
    });

    it("says nothing of the limit when every printing given is under it", async () => {
      ruleGives({ Island: 0.1 });
      await generateDeck();

      await screen.findByRole("button", { name: OPEN_THE_DECK });
      expect(screen.queryByText(/^Your limit/)).toBeNull();
    });

    it("says nothing of a limit the player did not set", async () => {
      ruleGives({ Counterspell: 80 });
      await generateDeck({ ...CONTROL_BRACKET_3, budget: /^No Limit/ });

      await screen.findByRole("button", { name: OPEN_THE_DECK });
      expect(screen.queryByText(/^Your limit/)).toBeNull();
    });

    it("keeps the whole deck, checked in its usual printings, when the rule's printings cannot be read", async () => {
      server.use(
        http.post(
          "/api/printings/resolve",
          () => new HttpResponse(null, { status: 502 })
        )
      );
      printingRuleWasSaved();
      await generateDeck();

      expect(
        await screen.findByText(
          "1 card has no known price, so your limit could not be checked: Island."
        )
      ).toBeInTheDocument();
      expect(
        storedDeckCards().reduce((sum, { quantity }) => sum + quantity, 0)
      ).toBe(STREAMED_COPIES);
      await waitForDeckOpened();
    });

    it("says nothing of the printings to a player who saved no rule", async () => {
      await generateDeck();

      await screen.findByRole("button", { name: OPEN_THE_DECK });
      expect(screen.queryByText("How the printings were chosen")).toBeNull();
    });

    it("looks the cards up by the streamed names and saves each basic land once, with its quantity", async () => {
      await generateDeck();

      await waitForDeckOpened();
      expect(collectionNames).toEqual([
        STREAMED_CARDS.map((card) => card.name),
      ]);
      expect(cardBodies.filter((body) => body.name === "Island")).toEqual([
        expect.objectContaining({
          quantity: 30,
          category: "land",
          zone: "main",
        }),
      ]);
      expect(storedCard("Island")?.quantity).toBe(30);
    });

    it("keeps the AI's category when it is a deck category, and falls back to the type line and text when it is not", async () => {
      await generateDeck();

      await waitForDeckOpened();
      expect(cardBody("Sol Ring")).toMatchObject({ category: "ramp" });
      // "counter" is not a deck category; Counterspell's "counter target" text files it as protection.
      expect(cardBody("Counterspell")).toMatchObject({
        category: "protection",
      });
    });

    it("saves a double-faced card under its full name with its front face's cost and category, and both faces with their text (B2-34)", async () => {
      await generateDeck();

      await waitForDeckOpened();
      const seaGate = recordedCard("Sea Gate Restoration");
      // The stream said "Sea Gate Restoration"; Scryfall answers with the whole card, so the name
      // lookup misses and the front face's text decides the category.
      expect(cardBody(seaGate.name)).toMatchObject({
        scryfallId: seaGate.id,
        category: "draw",
        quantity: 1,
        manaCost: "{4}{U}{U}{U}",
        oracleText: seaGate.card_faces
          ?.map((face) => face.oracle_text)
          .join(" // "),
      });
      const stored = storedCard(seaGate.name);
      expect(stored).toMatchObject({
        layout: "modal_dfc",
        isFlexibleLand: true,
      });
      expect(stored?.cardFaces?.map((face) => face.name)).toEqual([
        "Sea Gate Restoration",
        "Sea Gate, Reborn",
      ]);
    });

    it("saves a creature with its printed power and toughness (B2-34)", async () => {
      await generateDeck();

      await waitForDeckOpened();
      const solemn = recordedCard("Solemn Simulacrum");
      expect([solemn.power, solemn.toughness]).toEqual(["2", "2"]);
      expect(cardBody("Solemn Simulacrum")).toMatchObject({
        power: "2",
        toughness: "2",
      });
    });

    it("currently looks the cards up in batches of 75 names and drops the names Scryfall does not find without a word (pinned; see B2-34)", async () => {
      const unknown = Array.from({ length: 75 }, (_, index): CardEvent => ({
        type: "card",
        name: `Unknown Card ${index + 1}`,
        category: "other",
        quantity: 1,
      }));
      server.use(
        http.post(BUILD_URL, () =>
          ndjson(buildEvents({ cards: [...STREAMED_CARDS, ...unknown] }))
        )
      );

      await generateDeck();

      await waitForDeckOpened();
      expect(collectionNames.map((names) => names.length)).toEqual([75, 5]);
      expect(storedDeckCards().map((card) => card.name)).toEqual(
        STREAMED_CARDS.map((card) => recordedCard(card.name).name)
      );
      expect(screen.queryByText(/Unknown Card/)).toBeNull();
    });

    it("shows the corrections and waits for the player before opening a corrected deck", async () => {
      server.use(
        http.post(BUILD_URL, () =>
          ndjson(
            buildEvents({
              corrections: [
                {
                  action: "removed",
                  name: "Mana Crypt",
                  quantity: 1,
                  reason: "banned",
                },
              ],
            })
          )
        )
      );

      await generateDeck();

      expect(
        await screen.findByText("Removed Mana Crypt: banned in Commander")
      ).toBeInTheDocument();
      expect(
        sent.filter((line) => line === "POST /api/decks/deck-ai-1/cards")
      ).toHaveLength(STREAMED_CARDS.length);
      expect(onComplete).not.toHaveBeenCalled();
      fireEvent.click(screen.getByRole("button", { name: "Open the deck" }));
      expect(onComplete).toHaveBeenCalledWith(DECK_ID);
    });

    // The stream is untrusted input: a name the model wrote is shown cut, whatever the server sent.
    it.each([
      {
        language: "English",
        generateIn: () => generateDeck(),
        removal: "Removed {name}: no card has this name",
      },
      {
        language: "French",
        generateIn: generateDeckInFrench,
        removal: "Retrait de {name} : aucune carte ne porte ce nom",
      },
    ])(
      "shows an unknown card's 5,000-character name cut to 80 characters and … in $language",
      async ({ generateIn, removal }) => {
        server.use(
          http.post(BUILD_URL, () =>
            ndjson(
              buildEvents({
                corrections: [
                  {
                    action: "removed",
                    name: "A".repeat(5_000),
                    quantity: 1,
                    reason: "unknown_card",
                  },
                ],
              })
            )
          )
        );

        await generateIn();

        expect(
          await screen.findByText(
            removal.replace("{name}", `${"A".repeat(80)}…`)
          )
        ).toBeInTheDocument();
      }
    );

    it("tells the player when the list is a demo deck", async () => {
      server.use(
        http.post(BUILD_URL, () => ndjson(buildEvents({ source: "demo" })))
      );

      await generateDeck();

      await waitForDeckOpened();
      expect(
        screen.getByText(
          "Demo deck: no AI provider is configured on this deployment, so this is a placeholder list."
        )
      ).toBeInTheDocument();
    });
  });

  describe("the progress line while the deck builds", () => {
    const TALRAND_LINE = {
      en: `Commander: ${TALRAND}`,
      fr: `Commandant : ${TALRAND}`,
    };

    /**
     * Answers the build with a stream the test writes by hand, so it can read the progress
     * screen between two events. `send` writes events as NDJSON lines; `end` closes the stream.
     */
    function holdBuildStream() {
      const encoder = new TextEncoder();
      const held: { controller?: ReadableStreamDefaultController<Uint8Array> } =
        {};
      const body = new ReadableStream<Uint8Array>({
        start(controller) {
          held.controller = controller;
        },
      });
      server.use(
        http.post(
          BUILD_URL,
          () =>
            new HttpResponse(body, {
              headers: { "Content-Type": "application/x-ndjson" },
            })
        )
      );
      return {
        send(events: readonly unknown[]): void {
          const lines = events.map((event) => `${JSON.stringify(event)}\n`);
          held.controller?.enqueue(encoder.encode(lines.join("")));
        },
        end(): void {
          held.controller?.close();
        },
      };
    }

    it("shows each step of the build in French, never the server's English line", async () => {
      const build = holdBuildStream();
      await generateDeckInFrench();

      build.send([STATUS_EVENTS.thinking, STATUS_EVENTS.consulting]);
      expect(
        await screen.findByText("Consultation de l’oracle IA…")
      ).toBeInTheDocument();
      expect(document.body).not.toHaveTextContent(SERVER_STATUS_LINE);

      build.send([
        { type: "commander", name: TALRAND },
        STATUS_EVENTS.building,
      ]);
      expect(
        await screen.findByText("Construction de la liste de cartes…")
      ).toBeInTheDocument();
      expect(document.body).not.toHaveTextContent(SERVER_STATUS_LINE);

      build.send(buildEvents().slice(3));
      build.end();
      await waitForDeckOpened();
    });

    it("shows each step of the build in English to an English player", async () => {
      const build = holdBuildStream();
      await generateDeck();

      build.send([STATUS_EVENTS.thinking, STATUS_EVENTS.consulting]);
      expect(
        await screen.findByText("Consulting the AI oracle…")
      ).toBeInTheDocument();

      build.send([
        { type: "commander", name: TALRAND },
        STATUS_EVENTS.building,
      ]);
      expect(
        await screen.findByText("Building card list…")
      ).toBeInTheDocument();
      expect(screen.getByText(TALRAND_LINE.en)).toBeInTheDocument();

      build.send(buildEvents().slice(3));
      build.end();
      await waitForDeckOpened();
    });

    it.each([
      [
        "a server from before steps sends only its English line",
        { type: "status", message: "Consulting the AI oracle…" },
      ],
      [
        "the step is one this client does not know",
        { type: "status", step: "polishing", message: "Polishing the list…" },
      ],
    ])(
      "shows the generic line, not the server's text, when %s",
      async (_case, event) => {
        const build = holdBuildStream();
        await generateDeckInFrench();

        // The commander line shows once the status event before it was read.
        build.send([event, { type: "commander", name: TALRAND }]);
        expect(await screen.findByText(TALRAND_LINE.fr)).toBeInTheDocument();
        expect(screen.getByText("Réflexion…")).toBeInTheDocument();
        expect(screen.queryByText(event.message)).toBeNull();

        build.send(buildEvents().slice(2));
        build.end();
        await waitForDeckOpened();
      }
    );
  });

  describe("when something fails", () => {
    it("shows the allowance message when the build is refused, creates no deck, and offers Try again", async () => {
      const denial = aiCallDenialBody({
        code: "allowance_exhausted",
        route: "build",
        limit: 5,
        resetsAt: new Date("2026-12-01T00:00:00.000Z"),
      });
      server.use(
        http.post(BUILD_URL, () => HttpResponse.json(denial, { status: 429 }))
      );

      await generateDeck();

      expect(
        await screen.findByText(
          "Monthly AI deck builds used up (5). They reset on December 1, 2026. You can still build a deck by hand."
        )
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Try again" })
      ).toBeInTheDocument();
      expect(sent).toEqual(["POST /api/ai/build"]);
    });

    it("reports a failed build, and Try again returns to the plan with the answers kept", async () => {
      server.use(
        http.post(BUILD_URL, () =>
          HttpResponse.json({ error: "AI deck build failed" }, { status: 500 })
        )
      );

      await generateDeck();

      const failure = await screen.findByText(BUILD_FAILED);
      // A failed build is an error: it does not share the triangle of a warning.
      expect(
        failure.parentElement?.querySelector("[data-status='error']")
      ).toBeInTheDocument();
      expect(screen.queryByText(/AI deck build failed|500/)).toBeNull();
      expect(sent).toEqual(["POST /api/ai/build"]);

      server.resetHandlers();
      fireEvent.click(screen.getByRole("button", { name: "Try again" }));
      await screen.findByRole("heading", { name: HEADINGS.plan });
      generate();

      await waitForDeckOpened();
      expect(buildBodies).toEqual([
        {
          budget: 50,
          colors: ["U"],
          strategy: "Control",
          bracket: 3,
          commanderName: null,
        },
      ]);
    });

    it("shows each rule of a build the validator rejected, creates no deck, and Try again returns to the plan with the answers kept", async () => {
      server.use(
        http.post(BUILD_URL, () =>
          ndjson(
            rejectedBuildEvents([
              { code: "card_without_name", params: {} },
              { code: "invalid_quantity", params: { card: "Sol Ring" } },
              { code: "card_without_name", params: {} },
            ])
          )
        )
      );

      await generateDeck();

      expect(
        await screen.findByText("Sol Ring has an invalid quantity.")
      ).toBeInTheDocument();
      expect(
        screen.getAllByText(
          "The generated deck contains a card without a name."
        )
      ).toHaveLength(2);
      expect(screen.queryByRole("button", { name: OPEN_THE_DECK })).toBeNull();
      expect(sent).toEqual(["POST /api/ai/build"]);
      expect(deckBodies).toEqual([]);

      server.resetHandlers();
      fireEvent.click(screen.getByRole("button", { name: "Try again" }));
      await screen.findByRole("heading", { name: HEADINGS.plan });
      generate();

      await waitForDeckOpened();
      expect(buildBodies).toEqual([
        {
          budget: 50,
          colors: ["U"],
          strategy: "Control",
          bracket: 3,
          commanderName: null,
        },
      ]);
    });

    it("shows a French player the rule of a rejected build in French, never the server's English, and offers Réessayer", async () => {
      server.use(
        http.post(BUILD_URL, () =>
          ndjson(
            rejectedBuildEvents([
              {
                code: "cannot_share_command_zone",
                params: {
                  card: "Thrasios, Triton Hero",
                  commander: "Talrand, Sky Summoner",
                },
              },
            ])
          )
        )
      );

      await generateDeckInFrench();

      expect(
        await screen.findByText(
          "Thrasios, Triton Hero ne peut pas partager la zone de commandement avec Talrand, Sky Summoner."
        )
      ).toBeInTheDocument();
      expect(document.body).not.toHaveTextContent(/cannot share/);
      expect(
        screen.queryByRole("button", { name: "Ouvrir le deck" })
      ).toBeNull();
      expect(
        screen.getByRole("button", { name: "Réessayer" })
      ).toBeInTheDocument();
      expect(deckBodies).toEqual([]);
    });

    it.each([
      {
        language: "English",
        generateIn: generateDeck,
        line: "Anthropic, claude-haiku-4-5. The same brief would not produce the same plan.",
        tryAgain: "Try again",
      },
      {
        language: "French",
        generateIn: generateDeckInFrench,
        line: "Anthropic, claude-haiku-4-5. Les mêmes consignes ne produiraient pas le même plan.",
        tryAgain: "Réessayer",
      },
    ])(
      "names the provider and model of a rejected build above $tryAgain, in $language",
      async ({ generateIn, line, tryAgain }) => {
        server.use(
          http.post(BUILD_URL, () =>
            ndjson(
              rejectedBuildEvents(
                [{ code: "invalid_quantity", params: { card: "Sol Ring" } }],
                ANTHROPIC_CALL
              )
            )
          )
        );

        await generateIn();

        const statement = await screen.findByText(line);
        const button = screen.getByRole("button", { name: tryAgain });
        expect(
          statement.compareDocumentPosition(button) &
            Node.DOCUMENT_POSITION_FOLLOWING
        ).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
        expect(deckBodies).toEqual([]);
      }
    );

    it.each([
      ["ends without a done event", buildEvents().slice(0, -1)],
      [
        "carries an error event",
        [
          STATUS_EVENTS.thinking,
          { type: "error", message: "AI deck build failed" },
        ] satisfies readonly BuildEvent[],
      ],
    ])(
      "reports the build as failed and saves nothing when the stream %s",
      async (_case, events) => {
        server.use(http.post(BUILD_URL, () => ndjson(events)));

        await generateDeck();

        expect(await screen.findByText(BUILD_FAILED)).toBeInTheDocument();
        expect(
          screen.queryByText(/AI deck build failed|ended early/)
        ).toBeNull();
        expect(sent).toEqual(["POST /api/ai/build"]);
        expect(onComplete).not.toHaveBeenCalled();
      }
    );

    it("reports a stream that breaks after the server answered as a failed build, not as a lost connection", async () => {
      await answerUpToPlan();
      // The build request is the only one left, so `fetch` itself answers it (see
      // `ndjsonThenDropped` for why MSW cannot).
      const buildRequest = vi
        .fn<typeof fetch>()
        .mockResolvedValue(ndjsonThenDropped(buildEvents().slice(0, 4)));
      vi.stubGlobal("fetch", buildRequest);
      generate();

      expect(await screen.findByText(BUILD_FAILED)).toBeInTheDocument();
      expect(screen.queryByText(BUILD_UNREACHABLE)).toBeNull();
      expect(
        screen.getByRole("button", { name: "Try again" })
      ).toBeInTheDocument();
      expect(buildRequest).toHaveBeenCalledOnce();
      expect(buildRequest).toHaveBeenCalledWith(BUILD_URL, expect.anything());
      expect(onComplete).not.toHaveBeenCalled();
    });

    // The bodies are the route's own: its rate limit, and `requireAuth`'s 401.
    it.each([
      [
        "too many builds in a short time (429)",
        429,
        "Too many requests. Please wait 42s before retrying.",
        "Too many builds in a short time. Wait a minute, then try again.",
      ],
      [
        "an ended session (401)",
        401,
        "Unauthorized",
        "Your session has ended. Sign in again to build a deck with AI.",
      ],
    ])(
      "says what to do when the server refuses the build for %s, and offers Try again",
      async (_case, status, routeError, message) => {
        server.use(
          http.post(BUILD_URL, () =>
            HttpResponse.json({ error: routeError }, { status })
          )
        );

        await generateDeck();

        expect(await screen.findByText(message)).toBeInTheDocument();
        expect(screen.queryByText(routeError)).toBeNull();
        expect(
          screen.getByRole("button", { name: "Try again" })
        ).toBeInTheDocument();
        expect(sent).toEqual(["POST /api/ai/build"]);
      }
    );

    it("tells a French player to check the connection, never the browser's own error, when the build request fails on the network", async () => {
      server.use(http.post(BUILD_URL, () => HttpResponse.error()));

      await generateDeckInFrench();

      expect(
        await screen.findByText(
          "Impossible de joindre le serveur pour construire le deck. Vérifiez votre connexion et réessayez."
        )
      ).toBeInTheDocument();
      expect(document.body).not.toHaveTextContent(
        /failed to fetch|fetch failed/i
      );
      expect(
        screen.getByRole("button", { name: "Réessayer" })
      ).toBeInTheDocument();
      expect(onComplete).not.toHaveBeenCalled();
      // The browser's error goes to the log instead, as a warning: a player offline is no
      // incident for Sentry.
      expect(logger.warn).toHaveBeenCalledWith(
        "AI deck build failed",
        "useAIDeckBuild",
        expect.objectContaining({ cause: expect.any(TypeError) })
      );
      expect(logger.error).not.toHaveBeenCalled();
    });

    it("tells the player to check the connection when the build request gets no answer", async () => {
      server.use(http.post(BUILD_URL, () => HttpResponse.error()));

      await generateDeck();

      expect(await screen.findByText(BUILD_UNREACHABLE)).toBeInTheDocument();
      expect(document.body).not.toHaveTextContent(
        /failed to fetch|fetch failed/i
      );
      expect(
        screen.getByRole("button", { name: "Try again" })
      ).toBeInTheDocument();
      expect(sent).toEqual(["POST /api/ai/build"]);
      expect(onComplete).not.toHaveBeenCalled();
    });

    // The bodies are the route's own: its rate limit, `requireAuth`'s 401, and a server failure.
    it.each([
      [
        "too many builds in a short time (429)",
        429,
        "Too many requests. Please wait 42s before retrying.",
        "Trop de constructions en peu de temps. Patientez une minute, puis réessayez.",
      ],
      [
        "an ended session (401)",
        401,
        "Unauthorized",
        "Votre session a expiré. Reconnectez-vous pour construire un deck avec l’IA.",
      ],
      [
        "a server failure (500)",
        500,
        "AI deck build failed",
        "L’IA n’a pas pu construire votre deck. Réessayez.",
      ],
    ])(
      "tells a French player what to do when the server refuses the build for %s",
      async (_case, status, routeError, message) => {
        server.use(
          http.post(BUILD_URL, () =>
            HttpResponse.json({ error: routeError }, { status })
          )
        );

        await generateDeckInFrench();

        expect(await screen.findByText(message)).toBeInTheDocument();
        expect(screen.queryByText(routeError)).toBeNull();
        expect(
          screen.getByRole("button", { name: "Réessayer" })
        ).toBeInTheDocument();
        expect(onComplete).not.toHaveBeenCalled();
      }
    );

    it("says the built deck could not be saved and keeps it", async () => {
      failDeckCreation();

      await generateDeck();

      expect(await screen.findByText(DECK_NOT_SAVED)).toBeInTheDocument();
      expect(
        screen.getByRole("heading", { name: "AI is building your deck…" })
      ).toBeInTheDocument();
      expect(screen.queryByRole("heading", { name: HEADINGS.plan })).toBeNull();
      expect(
        screen.getByRole("button", { name: TRY_SAVING_AGAIN })
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Try again" })
      ).toBeInTheDocument();
      expect(screen.queryByText(/Database unavailable|HTTP 500/)).toBeNull();
      expect(sent).toEqual(["POST /api/ai/build", "POST /api/decks"]);
      expect(onComplete).not.toHaveBeenCalled();
    });

    it("saving again creates the deck without a new build", async () => {
      failDeckCreation({ once: true });
      await generateDeck();

      fireEvent.click(
        await screen.findByRole("button", { name: TRY_SAVING_AGAIN })
      );

      await waitForDeckOpened();
      expect(sent).toEqual([
        "POST /api/ai/build",
        "POST /api/decks",
        "POST /api/decks",
        "GET scryfall /cards/named",
        "PATCH /api/decks/deck-ai-1/command-zone",
        "POST scryfall /cards/collection",
        ...STREAMED_CARDS.map(() => "POST /api/decks/deck-ai-1/cards"),
      ]);
      expect(buildBodies).toHaveLength(1);
      expect(deckBodies).toEqual([
        { name: "AI Deck (Control)", isAIGenerated: true },
      ]);
      expect(useDeckStore.getState().decks[DECK_ID]?.commander?.name).toBe(
        TALRAND
      );
      expect(storedCard("Island")?.quantity).toBe(30);
      expect(onComplete).toHaveBeenCalledTimes(1);
    });

    it("saving again after a lost answer opens the deck the first save stored, and stores no second deck", async () => {
      const storedDeckIds = serveDeckCreatesAsTheRoute({
        loseFirstAnswer: true,
      });
      await generateDeck();

      fireEvent.click(
        await screen.findByRole("button", { name: TRY_SAVING_AGAIN })
      );

      fireEvent.click(
        await screen.findByRole("button", { name: OPEN_THE_DECK })
      );
      await waitFor(() => expect(onComplete).toHaveBeenCalledTimes(1));
      expect(storedDeckIds).toEqual([DECK_ID]);
      expect(onComplete).toHaveBeenCalledWith(DECK_ID);
      expect(buildBodies).toHaveLength(1);
    });

    it("stores a new build as a new deck after a saved one", async () => {
      const storedDeckIds = serveDeckCreatesAsTheRoute();
      await generateDeck();
      await waitForDeckOpened();

      await reopenWizard();
      await answerOpenWizardUpToCommander(CONTROL_BRACKET_3);
      fireEvent.click(
        screen.getByRole("button", { name: "Skip and let the AI choose" })
      );
      await screen.findByRole("heading", { name: HEADINGS.plan });
      generate();

      fireEvent.click(
        await screen.findByRole("button", { name: OPEN_THE_DECK })
      );
      await waitFor(() => expect(onComplete).toHaveBeenCalledTimes(2));
      expect(storedDeckIds).toEqual([DECK_ID, "deck-ai-2"]);
      expect(onComplete).toHaveBeenLastCalledWith("deck-ai-2");
    });

    it("saving again shows the build's corrections before opening the deck", async () => {
      failDeckCreation({ once: true });
      server.use(
        http.post(BUILD_URL, () =>
          ndjson(
            buildEvents({
              corrections: [
                {
                  action: "removed",
                  name: "Mana Crypt",
                  quantity: 1,
                  reason: "banned",
                },
              ],
            })
          )
        )
      );
      await generateDeck();

      fireEvent.click(
        await screen.findByRole("button", { name: TRY_SAVING_AGAIN })
      );

      expect(
        await screen.findByText("Removed Mana Crypt: banned in Commander")
      ).toBeInTheDocument();
      expect(onComplete).not.toHaveBeenCalled();
      fireEvent.click(screen.getByRole("button", { name: "Open the deck" }));
      expect(onComplete).toHaveBeenCalledWith(DECK_ID);
      expect(sent.slice(0, 3)).toEqual([
        "POST /api/ai/build",
        "POST /api/decks",
        "POST /api/decks",
      ]);
      expect(sent.filter((line) => line === "POST /api/ai/build")).toHaveLength(
        1
      );
    });

    it("keeps the message, sends no new build and opens no deck when saving again fails too", async () => {
      failDeckCreation();
      await generateDeck();

      fireEvent.click(
        await screen.findByRole("button", { name: TRY_SAVING_AGAIN })
      );

      await waitFor(() =>
        expect(sent).toEqual([
          "POST /api/ai/build",
          "POST /api/decks",
          "POST /api/decks",
        ])
      );
      expect(await screen.findByText(DECK_NOT_SAVED)).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: TRY_SAVING_AGAIN })
      ).toBeInTheDocument();
      expect(screen.queryByText(/Database unavailable|HTTP 500/)).toBeNull();
      expect(onComplete).not.toHaveBeenCalled();
    });

    it("starts a fresh build when the player chooses Try again after a failed save", async () => {
      failDeckCreation({ once: true });
      await generateDeck();

      fireEvent.click(await screen.findByRole("button", { name: "Try again" }));
      await screen.findByRole("heading", { name: HEADINGS.plan });
      expect(screen.queryByText(DECK_NOT_SAVED)).toBeNull();
      generate();

      await waitForDeckOpened();
      expect(sent.slice(0, 4)).toEqual([
        "POST /api/ai/build",
        "POST /api/decks",
        "POST /api/ai/build",
        "POST /api/decks",
      ]);
      expect(buildBodies).toHaveLength(2);
    });

    it("currently opens the deck without its commander, and creates no second deck, when the command zone cannot be saved (pinned; follow-up of the wizard-save-retry PR)", async () => {
      server.use(
        http.patch("/api/decks/:id/command-zone", () =>
          HttpResponse.json({ error: "Database unavailable" }, { status: 500 })
        )
      );

      await generateDeck();

      await waitForDeckOpened();
      expect(sent.filter((line) => line === "POST /api/decks")).toHaveLength(1);
      expect(useDeckStore.getState().decks[DECK_ID]?.commander).toBeNull();
      expect(storedDeckCards()).toHaveLength(STREAMED_CARDS.length);
      expect(
        screen.queryByRole("button", { name: TRY_SAVING_AGAIN })
      ).toBeNull();
    });

    it("leaves the commander empty and still saves the cards when Scryfall cannot resolve the streamed commander", async () => {
      server.use(
        http.post(BUILD_URL, () =>
          ndjson(buildEvents({ commander: "Zzyzx Nonexistent Card" }))
        )
      );

      await generateDeck();

      await waitForDeckOpened();
      expect(sent.slice(0, 4)).toEqual([
        "POST /api/ai/build",
        "POST /api/decks",
        "GET scryfall /cards/named",
        "POST scryfall /cards/collection",
      ]);
      expect(patchBodies).toEqual([]);
      expect(useDeckStore.getState().decks[DECK_ID]?.commander).toBeNull();
      expect(storedDeckCards()).toHaveLength(STREAMED_CARDS.length);
    });

    it("says the deck was created but its cards could not be added, and waits for the player, when Scryfall fails to look up a batch", async () => {
      failCardLookups();

      await generateDeck();

      expect(
        await screen.findByText(deckNotFinishedWithout(STREAMED_COPIES))
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: OPEN_THE_DECK })
      ).toBeInTheDocument();
      expect(onComplete).not.toHaveBeenCalled();
      // The deck exists: building or saving again would store a second one.
      expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
      expect(
        screen.queryByRole("button", { name: TRY_SAVING_AGAIN })
      ).toBeNull();
      expect(screen.queryByText(/503|Service Unavailable/)).toBeNull();
      expect(sent.filter((line) => line === "POST /api/decks")).toHaveLength(1);
      expect(storedDeckCards()).toEqual([]);
      // Only the commander was saved, through the command-zone route.
      expect(
        sent.filter((line) => line.startsWith("PATCH /api/decks"))
      ).toEqual(["PATCH /api/decks/deck-ai-1/command-zone"]);
      expect(
        sent.filter((line) => line === "POST /api/decks/deck-ai-1/cards")
      ).toHaveLength(0);
      expect(logger.error).toHaveBeenCalledWith(
        "Batch import error",
        "DeckWizard",
        expect.any(Error)
      );
      expect(screen.queryByText("Build was cancelled or failed.")).toBeNull();
      expect(screen.queryByText(BUILD_FAILED)).toBeNull();
    });

    it("opens the created deck, and only that one, when the player presses Open the deck", async () => {
      failCardLookups();
      await generateDeck();

      fireEvent.click(
        await screen.findByRole("button", { name: OPEN_THE_DECK })
      );

      expect(onComplete).toHaveBeenCalledOnce();
      expect(onComplete).toHaveBeenCalledWith(DECK_ID);
      expect(sent.filter((line) => line === "POST /api/decks")).toHaveLength(1);
      expect(buildBodies).toHaveLength(1);
    });

    it("counts only the copies of the batch Scryfall failed to look up, and keeps the cards added before", async () => {
      server.use(
        http.post(BUILD_URL, () =>
          ndjson(
            buildEvents({ cards: [...STREAMED_CARDS, ...UNRECORDED_CARDS] })
          )
        )
      );
      failCardLookups({ batchWith: "Unrecorded Card 75" });

      await generateDeck();

      // The second batch holds the last five unrecorded names, one copy each.
      expect(
        await screen.findByText(deckNotFinishedWithout(5))
      ).toBeInTheDocument();
      expect(storedDeckCards()).toHaveLength(STREAMED_CARDS.length);
      expect(storedCard("Island")?.quantity).toBe(30);
      expect(onComplete).not.toHaveBeenCalled();
    });

    it("says the deck was created but not finished, keeps the error out of sight and offers the deck, when opening it fails", async () => {
      const openFailure = new Error("The deck store could not open deck-ai-1");
      failOpeningTheCreatedDeck(openFailure);

      await generateDeck();

      expect(await screen.findByText(DECK_NOT_FINISHED)).toBeInTheDocument();
      expect(screen.queryByText(/could not open deck-ai-1/)).toBeNull();
      expect(logger.error).toHaveBeenCalledWith(
        expect.any(String),
        "DeckWizard",
        openFailure
      );
      // Not back on the plan, whose Generate Deck would build and store a second deck.
      expect(screen.queryByRole("heading", { name: HEADINGS.plan })).toBeNull();
      expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
      expect(onComplete).not.toHaveBeenCalled();

      fireEvent.click(screen.getByRole("button", { name: OPEN_THE_DECK }));

      expect(onComplete).toHaveBeenCalledWith(DECK_ID);
      expect(sent).toEqual(["POST /api/ai/build", "POST /api/decks"]);
    });

    it.each([
      [
        "Scryfall fails to look up the cards",
        () => failCardLookups(),
        "Votre deck a été créé, mais 34 cartes n’ont pas pu y être ajoutées. Ouvrez-le pour le terminer.",
      ],
      [
        "the created deck cannot be opened",
        () => failOpeningTheCreatedDeck(new Error("store failure")),
        "Votre deck a été créé, mais une partie n’a pas pu y être ajoutée. Ouvrez-le pour le terminer.",
      ],
    ])(
      "tells a French player the deck was created but not finished when %s",
      async (_case, failAfterTheCreate, message) => {
        failAfterTheCreate();

        await generateDeckInFrench();

        expect(await screen.findByText(message)).toBeInTheDocument();
        fireEvent.click(screen.getByRole("button", { name: "Ouvrir le deck" }));
        expect(onComplete).toHaveBeenCalledWith(DECK_ID);
      }
    );

    it("announces the unfinished deck as an alert, and lists no correction when the build made none", async () => {
      failCardLookups();

      await generateDeck();

      expect(await screen.findByRole("alert")).toHaveTextContent(
        deckNotFinishedWithout(STREAMED_COPIES)
      );
      expect(
        screen.queryByRole("heading", { name: /Checked against card data/ })
      ).toBeNull();
    });

    // I-02 2.2 and 5.3: every correction is shown, even when the deck could not be finished.
    it.each([
      [
        "Scryfall fails to look up a batch",
        () => failCardLookups(),
        deckNotFinishedWithout(STREAMED_COPIES),
      ],
      [
        "opening the created deck fails",
        () => failOpeningTheCreatedDeck(new Error("store failure")),
        DECK_NOT_FINISHED,
      ],
    ])(
      "lists the build's corrections under the notice, with a single Open the deck, when %s",
      async (_case, failAfterTheCreate, message) => {
        server.use(
          http.post(BUILD_URL, () =>
            ndjson(buildEvents({ corrections: [MANA_CRYPT_REMOVED] }))
          )
        );
        failAfterTheCreate();

        await generateDeck();

        expect(await screen.findByText(message)).toBeInTheDocument();
        expect(
          screen.getByRole("heading", {
            name: "Checked against card data: 1 correction",
          })
        ).toBeInTheDocument();
        expect(
          screen.getByText("Removed Mana Crypt: banned in Commander")
        ).toBeInTheDocument();
        expect(
          screen.getAllByRole("button", { name: OPEN_THE_DECK })
        ).toHaveLength(1);
        expect(onComplete).not.toHaveBeenCalled();

        fireEvent.click(screen.getByRole("button", { name: OPEN_THE_DECK }));

        expect(onComplete).toHaveBeenCalledOnce();
        expect(onComplete).toHaveBeenCalledWith(DECK_ID);
      }
    );

    // Was pinned as "currently keeps a card the server refused to save, and still opens the deck
    // (pinned; see B2-36)": a refused copy now counts as not added (I-01 slice 5).
    it("takes back a card the server refused to save, counts it as not added, and offers the unfinished deck without a toast", async () => {
      server.use(
        http.post("/api/decks/:id/cards", async ({ request }) => {
          const body = CardBody.parse(await request.json());
          return body.name === "Sol Ring"
            ? HttpResponse.json(
                { error: "Database unavailable" },
                { status: 500 }
              )
            : HttpResponse.json(
                { ...body, id: `row-${body.name}`, notes: null },
                { status: 201 }
              );
        })
      );

      await generateDeck();

      expect(
        await screen.findByText(DECK_NOT_FINISHED_WITHOUT_ONE_CARD)
      ).toBeInTheDocument();
      expect(
        screen.getAllByRole("button", { name: OPEN_THE_DECK })
      ).toHaveLength(1);
      expect(onComplete).not.toHaveBeenCalled();
      expect(storedCard("Sol Ring")).toBeUndefined();
      expect(storedCard("Island")?.id).toBe("row-Island");
      // The notice reports the refusal: no toast for the card, and never the server's words.
      expect(toastMessages()).toEqual([]);
      expect(screen.queryByText(/Database unavailable/)).toBeNull();
    });
  });

  // A save the player left behind by reopening the wizard still runs: its deck stays stored, but
  // what it ends with reaches neither the new build's screen nor `onComplete`, and its import
  // writes nothing after the reset, into its own deck or any other (I-02, #1984's QA).
  describe("a save left running by an earlier opening of the wizard", () => {
    /** The deck the earlier save creates; the reopened wizard's build stores `NEXT_DECK_ID`. */
    const EARLIER_DECK_ID = DECK_ID;
    const NEXT_DECK_ID = "deck-ai-2";
    const BUILDING_HEADING = "AI is building your deck…";
    /** What the save step logs, at info, when a save ends after the wizard was reset. */
    const LATE_SAVE_LOG = "Built deck save ended after the wizard was reset";

    /**
     * Reopens the wizard and builds again, as the player does once they left the earlier save,
     * with a build that waits for the test.
     *
     * @returns the held build request
     */
    async function buildAgainInTheReopenedWizard(): Promise<HeldRequest> {
      await reopenWizard();
      const nextBuild = holdNext("post", BUILD_URL);
      await answerOpenWizardUpToCommander(CONTROL_BRACKET_3);
      fireEvent.click(
        screen.getByRole("button", { name: "Skip and let the AI choose" })
      );
      await screen.findByRole("heading", { name: HEADINGS.plan });
      generate();
      await nextBuild.asked;
      return nextBuild;
    }

    /** The cards of `deckId` the server stored: the store gave them the server's row id. */
    function savedCardsOf(deckId: string): readonly DeckCard[] {
      const cards = useDeckStore.getState().decks[deckId]?.cards ?? [];
      return cards.filter((card) => card.id.startsWith("row-"));
    }

    /** Lets the reopened wizard's build finish, and waits for its deck to open. */
    async function finishTheNextBuild(nextBuild: HeldRequest): Promise<void> {
      nextBuild.answer(ndjson(buildEvents()));
      fireEvent.click(
        await screen.findByRole("button", { name: OPEN_THE_DECK })
      );
      await waitFor(() =>
        expect(onComplete).toHaveBeenCalledWith(NEXT_DECK_ID)
      );
    }

    /** The card rows the app asked the server to add to `deckId`. */
    function cardRequestsTo(deckId: string): readonly string[] {
      return sent.filter(
        (request) => request === `POST /api/decks/${deckId}/cards`
      );
    }

    /** Two builds with no card in common, so a card in the wrong deck shows. */
    const EARLIER_BUILD_CARDS = STREAMED_CARDS.slice(0, 2);
    const NEXT_BUILD_CARDS = STREAMED_CARDS.slice(2);
    /** The copies of `EARLIER_BUILD_CARDS`: Sol Ring and 30 Islands. */
    const EARLIER_BUILD_COPIES = 31;

    it("writes none of the earlier build's cards into the new build's deck when its lookup answers after the new deck was created", async () => {
      const info = vi.spyOn(logger, "info").mockImplementation(() => undefined);
      serveDeckCreatesAsTheRoute();
      server.use(
        http.post(
          BUILD_URL,
          () => ndjson(buildEvents({ cards: EARLIER_BUILD_CARDS })),
          { once: true }
        )
      );
      const earlierLookup = holdNext("post", `${SCRYFALL}/cards/collection`);
      await generateDeck();
      await earlierLookup.asked;
      const nextBuild = await buildAgainInTheReopenedWizard();
      nextBuild.answer(ndjson(buildEvents({ cards: NEXT_BUILD_CARDS })));
      // The new save created and opened its deck; its Scryfall lookups queue behind the held one.
      await waitFor(() =>
        expect(useDeckStore.getState().activeDeckId).toBe(NEXT_DECK_ID)
      );

      earlierLookup.answer(
        HttpResponse.json(
          collectionAnswer(EARLIER_BUILD_CARDS.map((card) => card.name))
        )
      );
      fireEvent.click(
        await screen.findByRole("button", { name: OPEN_THE_DECK })
      );
      await waitFor(() =>
        expect(onComplete).toHaveBeenCalledWith(NEXT_DECK_ID)
      );

      expect(savedCardsOf(NEXT_DECK_ID).map((card) => card.name)).toEqual(
        NEXT_BUILD_CARDS.map((card) => recordedCard(card.name).name)
      );
      expect(cardRequestsTo(NEXT_DECK_ID)).toHaveLength(
        NEXT_BUILD_CARDS.length
      );
      // The stopgap: the earlier deck keeps what it had, and gets no card it was still owed.
      expect(savedCardsOf(EARLIER_DECK_ID)).toEqual([]);
      expect(info).toHaveBeenCalledWith(LATE_SAVE_LOG, "DeckWizard", {
        deckId: EARLIER_DECK_ID,
        cardsAdded: 0,
        cardsNotAdded: EARLIER_BUILD_COPIES,
        stoppedBy: "wizardReset",
      });
    });

    it("keeps the new build on screen, and opens only its deck, when the earlier save's card lookup fails late", async () => {
      const storedDeckIds = serveDeckCreatesAsTheRoute();
      const earlierLookup = holdNext("post", `${SCRYFALL}/cards/collection`);
      await generateDeck();
      await earlierLookup.asked;
      const nextBuild = await buildAgainInTheReopenedWizard();

      earlierLookup.answer(new HttpResponse(null, { status: 503 }));
      await waitFor(() =>
        expect(logger.error).toHaveBeenCalledWith(
          "Batch import error",
          "DeckWizard",
          expect.any(Error)
        )
      );

      expect(
        screen.queryByText(deckNotFinishedWithout(STREAMED_COPIES))
      ).toBeNull();
      expect(screen.queryByRole("button", { name: OPEN_THE_DECK })).toBeNull();
      expect(
        screen.getByRole("heading", { name: BUILDING_HEADING })
      ).toBeInTheDocument();

      await finishTheNextBuild(nextBuild);
      expect(onComplete.mock.calls).toEqual([[NEXT_DECK_ID]]);
      expect(storedDeckIds).toEqual([EARLIER_DECK_ID, NEXT_DECK_ID]);
      expect(
        screen.queryByText(deckNotFinishedWithout(STREAMED_COPIES))
      ).toBeNull();
    });

    it("does not open the earlier deck in the middle of the new build when the earlier save's card lookup succeeds late", async () => {
      const info = vi.spyOn(logger, "info").mockImplementation(() => undefined);
      serveDeckCreatesAsTheRoute();
      const earlierLookup = holdNext("post", `${SCRYFALL}/cards/collection`);
      await generateDeck();
      await earlierLookup.asked;
      const nextBuild = await buildAgainInTheReopenedWizard();

      earlierLookup.answer(
        HttpResponse.json(
          collectionAnswer(STREAMED_CARDS.map((card) => card.name))
        )
      );
      // The earlier save has ended once it logged its end.
      await waitFor(() =>
        expect(info).toHaveBeenCalledWith(
          LATE_SAVE_LOG,
          "DeckWizard",
          expect.objectContaining({ deckId: EARLIER_DECK_ID })
        )
      );

      expect(onComplete).not.toHaveBeenCalled();
      expect(
        screen.getByRole("heading", { name: BUILDING_HEADING })
      ).toBeInTheDocument();

      await finishTheNextBuild(nextBuild);
      expect(onComplete.mock.calls).toEqual([[NEXT_DECK_ID]]);
    });

    it("logs the earlier save's late end at info, with its deck id and the copies it added and did not add", async () => {
      const info = vi.spyOn(logger, "info").mockImplementation(() => undefined);
      serveDeckCreatesAsTheRoute();
      const earlierLookup = holdNext("post", `${SCRYFALL}/cards/collection`);
      await generateDeck();
      await earlierLookup.asked;
      const nextBuild = await buildAgainInTheReopenedWizard();

      earlierLookup.answer(new HttpResponse(null, { status: 503 }));

      // Its one lookup was sent before the reset and failed after it: the import ran to its end.
      await waitFor(() =>
        expect(info).toHaveBeenCalledWith(LATE_SAVE_LOG, "DeckWizard", {
          deckId: EARLIER_DECK_ID,
          cardsAdded: 0,
          cardsNotAdded: STREAMED_COPIES,
          stoppedBy: null,
        })
      );
      expect(info).toHaveBeenCalledOnce();

      await finishTheNextBuild(nextBuild);
    });

    it("keeps the new build on screen, with no offer to save the earlier deck again, when the earlier create fails late", async () => {
      const earlierCreate = holdNext("post", "/api/decks");
      await generateDeck();
      await earlierCreate.asked;
      const nextBuild = await buildAgainInTheReopenedWizard();

      earlierCreate.answer(
        HttpResponse.json({ error: "Database unavailable" }, { status: 500 })
      );
      await waitFor(() =>
        expect(logger.error).toHaveBeenCalledWith(
          "Deck create error",
          "DeckWizard",
          expect.any(Error)
        )
      );

      expect(screen.queryByText(DECK_NOT_SAVED)).toBeNull();
      expect(
        screen.queryByRole("button", { name: TRY_SAVING_AGAIN })
      ).toBeNull();
      expect(
        screen.getByRole("heading", { name: BUILDING_HEADING })
      ).toBeInTheDocument();

      // The earlier create stored nothing, so the new build's deck is the first the server stores.
      nextBuild.answer(ndjson(buildEvents()));
      await waitForDeckOpened();
      expect(onComplete).toHaveBeenCalledOnce();
    });

    it("raises no toast on the new build's screen when the server refuses a card the earlier save sent before the reset", async () => {
      const info = vi.spyOn(logger, "info").mockImplementation(() => undefined);
      serveDeckCreatesAsTheRoute();
      server.use(
        http.post(
          BUILD_URL,
          () => ndjson(buildEvents({ cards: EARLIER_BUILD_CARDS })),
          { once: true }
        )
      );
      const earlierCardWrite = holdNext("post", "/api/decks/:id/cards");
      await generateDeck();
      await earlierCardWrite.asked;
      const nextBuild = await buildAgainInTheReopenedWizard();

      earlierCardWrite.answer(
        HttpResponse.json({ error: "Database unavailable" }, { status: 500 })
      );
      await waitFor(() =>
        expect(info).toHaveBeenCalledWith(
          LATE_SAVE_LOG,
          "DeckWizard",
          expect.objectContaining({ deckId: EARLIER_DECK_ID })
        )
      );

      expect(toastMessages()).toEqual([]);
      // Support's trail counts the refused Sol Ring with the 30 Islands the reset left unwritten.
      expect(info).toHaveBeenCalledWith(LATE_SAVE_LOG, "DeckWizard", {
        deckId: EARLIER_DECK_ID,
        cardsAdded: 0,
        cardsNotAdded: EARLIER_BUILD_COPIES,
        stoppedBy: "wizardReset",
      });
      expect(screen.getByText("Generating deck…")).toBeInTheDocument();

      await finishTheNextBuild(nextBuild);
      expect(toastMessages()).toEqual([]);
    });

    it("keeps the earlier deck's import progress off the new build's screen", async () => {
      const info = vi.spyOn(logger, "info").mockImplementation(() => undefined);
      serveDeckCreatesAsTheRoute();
      const earlierCommander = holdNext("get", `${SCRYFALL}/cards/named`);
      await generateDeck();
      await earlierCommander.asked;
      const nextBuild = await buildAgainInTheReopenedWizard();

      // The earlier save goes on to its import, which writes nothing and counts nothing on the new
      // build's screen: the wizard was reset, so neither the commander nor any card goes into a deck.
      earlierCommander.answer(HttpResponse.json(TALRAND_NAMED_RECORDED));
      await waitFor(() =>
        expect(info).toHaveBeenCalledWith(LATE_SAVE_LOG, "DeckWizard", {
          deckId: EARLIER_DECK_ID,
          cardsAdded: 0,
          cardsNotAdded: STREAMED_COPIES,
          stoppedBy: "wizardReset",
        })
      );

      expect(screen.queryByText("Adding cards to your deck…")).toBeNull();
      expect(
        screen.queryByText(`${STREAMED_COPIES} / ${STREAMED_COPIES} cards…`)
      ).toBeNull();
      expect(screen.getByText("Generating deck…")).toBeInTheDocument();
      expect(
        useDeckStore.getState().decks[EARLIER_DECK_ID]?.commander
      ).toBeNull();

      await finishTheNextBuild(nextBuild);
    });

    describe("when the earlier create answers late", () => {
      /** The deck the held earlier create stores; the new build's deck is then `DECK_ID`. */
      const LATE_DECK_ID = "deck-late";

      /** Answers the held earlier create with a stored deck, `LATE_DECK_ID`. */
      function storeTheEarlierDeck(earlierCreate: HeldRequest): void {
        earlierCreate.answer(
          HttpResponse.json(
            storedDeckRow(LATE_DECK_ID, { name: "AI Deck (Control)" }),
            { status: 201 }
          )
        );
      }

      it("keeps the new build's deck the open deck when the earlier create answers after that deck opened", async () => {
        const info = vi
          .spyOn(logger, "info")
          .mockImplementation(() => undefined);
        const earlierCreate = holdNext("post", "/api/decks");
        await generateDeck();
        await earlierCreate.asked;
        const nextBuild = await buildAgainInTheReopenedWizard();
        nextBuild.answer(ndjson(buildEvents()));
        await waitForDeckOpened();

        storeTheEarlierDeck(earlierCreate);
        await waitFor(() =>
          expect(info).toHaveBeenCalledWith(LATE_SAVE_LOG, "DeckWizard", {
            deckId: LATE_DECK_ID,
            cardsAdded: 0,
            cardsNotAdded: STREAMED_COPIES,
            stoppedBy: "wizardReset",
          })
        );

        expect(useDeckStore.getState().activeDeckId).toBe(DECK_ID);
        expect(onComplete.mock.calls).toEqual([[DECK_ID]]);
        expect(
          sent.filter((request) => request.includes(LATE_DECK_ID))
        ).toEqual([]);
      });

      it("fills and opens the new build's deck, and leaves the earlier deck closed and empty, when the earlier create answers while the new deck's cards import", async () => {
        const info = vi
          .spyOn(logger, "info")
          .mockImplementation(() => undefined);
        const earlierCreate = holdNext("post", "/api/decks");
        await generateDeck();
        await earlierCreate.asked;
        const nextBuild = await buildAgainInTheReopenedWizard();
        const nextLookup = holdNext("post", `${SCRYFALL}/cards/collection`);
        nextBuild.answer(ndjson(buildEvents()));
        await nextLookup.asked;

        storeTheEarlierDeck(earlierCreate);
        await waitFor(() =>
          expect(info).toHaveBeenCalledWith(
            LATE_SAVE_LOG,
            "DeckWizard",
            expect.objectContaining({ deckId: LATE_DECK_ID })
          )
        );
        expect(useDeckStore.getState().activeDeckId).toBe(DECK_ID);

        nextLookup.answer(
          HttpResponse.json(
            collectionAnswer(STREAMED_CARDS.map((card) => card.name))
          )
        );
        await waitForDeckOpened();

        expect(onComplete.mock.calls).toEqual([[DECK_ID]]);
        expect(savedCardsOf(DECK_ID).map((card) => card.name)).toEqual(
          STREAMED_CARDS.map((card) => recordedCard(card.name).name)
        );
        expect(storedCard("Island")?.quantity).toBe(30);
        expect(useDeckStore.getState().decks[LATE_DECK_ID]?.cards).toEqual([]);
        expect(
          sent.filter((request) => request.includes(LATE_DECK_ID))
        ).toEqual([]);
      });
    });
  });

  // The store adds cards to its open deck, so a save writes only while its deck is that deck. When
  // the player opens another deck during the import, the rest of the build would land there (I-02).
  describe("a save whose deck stops being the open deck", () => {
    const OTHER_DECK_ID = "deck-other";

    it("stops the import, writes nothing into the other deck, and says its own deck is unfinished, when another deck opens while the cards import", async () => {
      useDeckStore.setState((state) => ({
        decks: {
          ...state.decks,
          [OTHER_DECK_ID]: aDeck({ id: OTHER_DECK_ID, name: "Other deck" }),
        },
      }));
      const lookup = holdNext("post", `${SCRYFALL}/cards/collection`);
      await generateDeck();
      await lookup.asked;

      await act(() => useDeckStore.getState().setActiveDeck(OTHER_DECK_ID));
      lookup.answer(
        HttpResponse.json(
          collectionAnswer(STREAMED_CARDS.map((card) => card.name))
        )
      );

      expect(
        await screen.findByText(deckNotFinishedWithout(STREAMED_COPIES))
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: OPEN_THE_DECK })
      ).toBeInTheDocument();
      expect(onComplete).not.toHaveBeenCalled();
      expect(useDeckStore.getState().decks[OTHER_DECK_ID]?.cards).toEqual([]);
      expect(sent.filter((request) => request.includes(OTHER_DECK_ID))).toEqual(
        []
      );
      expect(useDeckStore.getState().activeDeckId).toBe(OTHER_DECK_ID);
    });
  });
});
