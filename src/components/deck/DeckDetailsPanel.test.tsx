/**
 * The builder's deck details panel, driven as a player would.
 *
 * Sociable: the real deck store, the real deck API client and the real
 * Scryfall client run; only `fetch` is replaced, by a recorder that answers
 * every deck request with 200, a Scryfall ban-list search with the cards
 * `bannedIn` names for that format, the combo lookup with no combo, or
 * with `combosStatus` when a test makes it fail or hold it pending, and the
 * Rule 0 sheet with no sheet yet. A control counts as working when the deck
 * in the store changes and the matching `PATCH /api/decks/[id]` leaves the page.
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import type { DeckFormat } from "@/lib/deck/formats";
import {
  createGuestDeck,
  GUEST_DECK_ID,
  loadGuestDeck,
} from "@/lib/deck/guest-deck";
import { useDeckStore } from "@/lib/deck/store";
import { createEmptyDeck } from "@/lib/deck/store-factories";
import type { Deck } from "@/lib/deck/types";
import { aDeckCard } from "@/test/builders/card";
import { aScryfallCard } from "@/test/builders/scryfall";
import { renderWithProviders } from "@/test/render";
import { DeckDetailsPanel } from "./DeckDetailsPanel";
import { deckPrimerEditorDialogCode } from "./DeckPrimerEditorDialogSlot";
import { formatSwitchPreviewCode } from "./FormatSwitchPreviewSlot";

const DECK_ID = "deck-1";

/** The cards Scryfall lists as banned in each format, for this test. */
let bannedIn: Partial<Record<DeckFormat, readonly string[]>> = {};
/** The cards Scryfall lists as restricted in each format, for this test. */
let notAsCommanderIn: typeof bannedIn = {};

/**
 * Scryfall's answer to a `banned:<format>` search: the cards `bannedIn` names
 * (`notAsCommanderIn` for `restricted:<format>`),
 * or its 404 for a search that matches nothing.
 */
function scryfallBanListAnswer(url: URL): Response {
  const [, status, format] =
    /(banned|restricted):(\w+)/.exec(url.searchParams.get("q") ?? "") ?? [];
  const lists = status === "restricted" ? notAsCommanderIn : bannedIn;
  const names = Object.entries(lists).find(([key]) => key === format)?.[1];
  if (!names || names.length === 0) {
    return Response.json({ object: "error" }, { status: 404 });
  }
  return Response.json({
    object: "list",
    has_more: false,
    data: names.map((name, index) =>
      aScryfallCard({ id: `banned-${index}`, name })
    ),
  });
}

/** A request the deck API client sent, with its JSON body parsed. */
interface SentRequest {
  readonly method: string;
  readonly url: string;
  readonly body: unknown;
}

let sent: SentRequest[] = [];
// The switch preview loads on demand; here its code has arrived.
beforeAll(() => formatSwitchPreviewCode.load());

/** The status the fake server answers every request with. */
let serverStatus = 200;
/**
 * The status of the combo lookup, `POST /api/combos`, which finds no combo;
 * `"pending"` never answers, so the lookup stays pending.
 */
let combosStatus: number | "pending" = 200;
/**
 * The status of `GET /api/decks/:id/rule-zero`, which finds no stored sheet;
 * a 500 answers as the route does when the sheet table is missing.
 */
let ruleZeroStatus = 200;

/** Bodies of the deck metadata saves, in the order they were sent. */
function deckPatches(): readonly unknown[] {
  return sent
    .filter(
      ({ method, url }) => method === "PATCH" && url === `/api/decks/${DECK_ID}`
    )
    .map(({ body }) => body);
}

/** The deck as the store holds it now. */
function storedDeck(): Deck | undefined {
  return useDeckStore.getState().decks[DECK_ID];
}

/** Opens the builder's deck as the active deck, with optional saved details. */
function openDeck(details: Partial<Deck> = {}): void {
  useDeckStore.setState({
    decks: { [DECK_ID]: { ...createEmptyDeck(DECK_ID, "Tokens"), ...details } },
    activeDeckId: DECK_ID,
  });
}

/** Mounts the panel the way the builder page does: fed from the store's deck. */
function BuilderDeckDetails({
  deckId = DECK_ID,
}: {
  readonly deckId?: string;
}) {
  const deck = useDeckStore((state) => state.decks[deckId]);
  return deck ? <DeckDetailsPanel deck={deck} /> : null;
}

function renderPanel(locale: "en" | "fr" = "en") {
  renderWithProviders(<BuilderDeckDetails />, { locale });
}

beforeEach(() => {
  sent = [];
  serverStatus = 200;
  combosStatus = 200;
  ruleZeroStatus = 200;
  bannedIn = {};
  notAsCommanderIn = {};
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = new URL(String(input), "http://localhost");
      if (url.pathname === "/cards/search") return scryfallBanListAnswer(url);
      if (url.pathname === "/api/combos") {
        if (combosStatus === "pending") {
          return new Promise<Response>(() => undefined);
        }
        return Response.json({ combos: [] }, { status: combosStatus });
      }
      if (url.pathname === `/api/decks/${DECK_ID}/rule-zero`) {
        if (ruleZeroStatus !== 200) {
          return Response.json(
            { error: "Internal server error" },
            { status: ruleZeroStatus }
          );
        }
        return Response.json({ sheet: null });
      }
      sent.push({
        method: init?.method ?? "GET",
        url: String(input),
        body:
          typeof init?.body === "string" ? JSON.parse(init.body) : undefined,
      });
      return new Response("{}", {
        status: serverStatus,
        headers: { "Content-Type": "application/json" },
      });
    })
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
  useDeckStore.setState({ decks: {}, activeDeckId: null });
  localStorage.clear();
});

describe("DeckDetailsPanel", () => {
  // I-92: an owner coming back to a deck sees when they last touched it.
  describe("dates", () => {
    const NOW = new Date("2026-11-21T12:00:00.000Z");

    beforeEach(() => {
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(NOW);
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it("shows when the deck was created and when it was last updated", () => {
      openDeck({
        createdAt: new Date("2026-03-03T09:00:00.000Z"),
        updatedAt: new Date("2026-11-19T12:00:00.000Z"),
      });
      renderPanel();
      const details = screen.getByRole("region", { name: "Deck details" });

      expect(
        within(details).getByText(/^Created/).parentElement
      ).toHaveTextContent("Created Mar 3, 2026 · Updated 2 days ago");
    });

    it("moves the update date to the store's after an edit in this session", async () => {
      const user = userEvent.setup();
      openDeck({ updatedAt: new Date("2026-11-19T12:00:00.000Z") });
      renderPanel();
      const details = screen.getByRole("region", { name: "Deck details" });

      await user.click(
        within(details).getByRole("button", { name: "Add tag" })
      );
      await user.type(
        within(details).getByPlaceholderText("tag name…"),
        "Tokens{Enter}"
      );

      expect(storedDeck()?.updatedAt).toEqual(NOW);
      expect(
        within(details)
          .getByText(/^Updated/)
          .querySelector("time")
      ).toHaveAttribute("datetime", NOW.toISOString());
    });
  });

  describe("tags", () => {
    it("adds the tag the player types and saves the deck's tags", async () => {
      const user = userEvent.setup();
      openDeck();
      renderPanel();
      const details = screen.getByRole("region", { name: "Deck details" });

      await user.click(
        within(details).getByRole("button", { name: "Add tag" })
      );
      await user.type(
        within(details).getByPlaceholderText("tag name…"),
        "Tokens{Enter}"
      );

      expect(
        within(details).getByRole("button", { name: "Remove tag Tokens" })
      ).toBeInTheDocument();
      expect(storedDeck()?.tags).toEqual(["Tokens"]);
      expect(deckPatches()).toEqual([{ tags: ["Tokens"] }]);
    });

    it("keeps the add-tag control named once the deck has tags", async () => {
      const user = userEvent.setup();
      openDeck({ tags: ["casual"] });
      renderPanel();
      const details = screen.getByRole("region", { name: "Deck details" });

      await user.click(
        within(details).getByRole("button", { name: "Add tag" })
      );
      await user.type(
        within(details).getByPlaceholderText("tag name…"),
        "WIP{Enter}"
      );

      expect(deckPatches()).toEqual([{ tags: ["casual", "WIP"] }]);
    });
  });

  describe("description", () => {
    // The editor loads on demand; here its code has arrived.
    beforeAll(() => deckPrimerEditorDialogCode.load());

    it("saves the description the player writes", async () => {
      const user = userEvent.setup();
      openDeck();
      renderPanel();
      const details = screen.getByRole("region", { name: "Deck details" });

      await user.click(
        within(details).getByRole("button", { name: "Edit description" })
      );
      // The primer editor opens in a dialog, outside the panel's region.
      const editor = screen.getByRole("dialog", { name: "Edit description" });
      await user.type(
        within(editor).getByRole("textbox"),
        "Go wide, then sacrifice the tokens."
      );
      await user.keyboard("{Control>}{Enter}{/Control}");

      expect(storedDeck()?.description).toBe(
        "Go wide, then sacrifice the tokens."
      );
      expect(deckPatches()).toEqual([
        { description: "Go wide, then sacrifice the tokens." },
      ]);
    });

    it("saves the description once when the player clicks Save", async () => {
      const user = userEvent.setup();
      openDeck();
      renderPanel();
      const details = screen.getByRole("region", { name: "Deck details" });

      await user.click(
        within(details).getByRole("button", { name: "Edit description" })
      );
      const editor = screen.getByRole("dialog", { name: "Edit description" });
      await user.type(within(editor).getByRole("textbox"), "Aristocrats.");
      await user.click(within(editor).getByRole("button", { name: "Save" }));

      expect(deckPatches()).toEqual([{ description: "Aristocrats." }]);
    });
  });

  describe("target bracket", () => {
    it("offers the five official brackets with the target pressed, and saves the one picked", async () => {
      const user = userEvent.setup();
      openDeck({ targetBracket: 3 });
      renderPanel();
      const details = screen.getByRole("region", { name: "Deck details" });
      const target = within(details).getByRole("group", {
        name: "Target bracket",
      });

      const brackets = within(target).getAllByRole("button");
      expect(brackets).toHaveLength(5);
      [
        "Bracket 1: Exhibition",
        "Bracket 2: Battlecruiser",
        "Bracket 3: Clash",
        "Bracket 4: High-Power",
        "Bracket 5: Unlimited",
      ].forEach((name, index) =>
        expect(brackets[index]).toHaveAccessibleName(name)
      );
      expect(
        within(target).getByRole("button", { pressed: true })
      ).toHaveAccessibleName("Bracket 3: Clash");

      await user.click(
        within(target).getByRole("button", { name: "Bracket 4: High-Power" })
      );

      expect(
        within(target).getByRole("button", { pressed: true })
      ).toHaveAccessibleName("Bracket 4: High-Power");
      expect(storedDeck()?.targetBracket).toBe(4);
      expect(deckPatches()).toEqual([{ targetBracket: 4 }]);
    });

    it("names the target bracket and each bracket in French", () => {
      openDeck({ targetBracket: 2 });
      renderPanel("fr");
      const details = screen.getByRole("region", { name: "Détails du deck" });
      const target = within(details).getByRole("group", {
        name: "Bracket cible",
      });

      expect(
        within(target).getByRole("button", { pressed: true })
      ).toHaveAccessibleName("Bracket 2 : Battlecruiser");
      expect(
        within(target).getByRole("button", { name: "Bracket 3 : Affrontement" })
      ).toBeInTheDocument();
    });

    // I-64 requirement 4.5: a finger learned the name of a bracket only by choosing it.
    it("names the five brackets behind an info button", async () => {
      const user = userEvent.setup();
      openDeck({ targetBracket: 3 });
      renderPanel();

      await user.click(
        screen.getByRole("button", { name: "About Target bracket" })
      );

      expect(await screen.findByRole("note")).toHaveTextContent(
        "1 Exhibition · 2 Battlecruiser · 3 Clash · 4 High-Power · 5 Unlimited"
      );
    });

    // Sonar S6819: a native fieldset carries the group role, named as before.
    it("groups the brackets in a native fieldset named by its label", () => {
      openDeck({ targetBracket: 3 });
      renderPanel();
      const details = screen.getByRole("region", { name: "Deck details" });

      const target = within(details).getByRole("group", {
        name: "Target bracket",
      });
      expect(target).toBeInstanceOf(HTMLFieldSetElement);
      expect(target).not.toHaveAttribute("role");
    });

    it("leaves the target bracket out of a format without brackets", () => {
      openDeck({ format: "modern" });
      renderPanel();
      const details = screen.getByRole("region", { name: "Deck details" });

      expect(
        within(details).queryByRole("group", { name: "Target bracket" })
      ).toBeNull();
    });
  });

  describe("path to the target bracket", () => {
    /** Two Game Changers on Wizards' list, as the builder stores them. */
    const twoGameChangers = ["Rhystic Study", "Smothering Tithe"].map((name) =>
      aDeckCard({ id: name, name, cmc: 3, isGameChanger: true })
    );

    /** The lines of the "To reach Bracket N" list, in order. */
    function pathLines(list: HTMLElement): readonly (string | null)[] {
      return within(list)
        .getAllByRole("listitem")
        .map((item) => item.textContent);
    }

    it("lists the Game Changers a Bracket 2 target allows none of, under the target picker, before any heuristic line", () => {
      openDeck({ targetBracket: 2, cards: twoGameChangers });
      renderPanel();
      const details = screen.getByRole("region", { name: "Deck details" });

      const list = within(details).getByRole("region", {
        name: "To reach Bracket 2",
      });
      expect(
        within(list).getByText("Estimated bracket of this list: 3.")
      ).toBeInTheDocument();
      expect(pathLines(list)).toEqual([
        "Bracket 2 allows no Game Changers. This list has 2: Rhystic Study and Smothering Tithe.",
        "Two-card combos: not checked. The combo lookup starts once the commander and the main deck hold 10 different cards together.",
        "This list has 2 cards: too few cards for the heuristic part, so only the official rules above set the estimate.",
      ]);
      const picker = within(details).getByRole("group", {
        name: "Target bracket",
      });
      expect(
        picker.compareDocumentPosition(list) & Node.DOCUMENT_POSITION_FOLLOWING
      ).toBeTruthy();
    });

    it("says no official rule stops the deck once the player picks the estimated bracket, and that a list under ten cards was not checked for combos (I-77 4.3)", async () => {
      const user = userEvent.setup();
      openDeck({ targetBracket: 2, cards: twoGameChangers });
      renderPanel();
      const details = screen.getByRole("region", { name: "Deck details" });

      await user.click(
        within(details).getByRole("button", { name: "Bracket 3: Clash" })
      );

      const list = within(details).getByRole("region", {
        name: "To reach Bracket 3",
      });
      expect(pathLines(list)).toEqual([
        "No official rule stops this deck at Bracket 3.",
        "Two-card combos: not checked. The combo lookup starts once the commander and the main deck hold 10 different cards together.",
      ]);
    });

    it("says the combo floor was not checked when the combo lookup fails", async () => {
      combosStatus = 503;
      const creatures = Array.from({ length: 8 }, (_, index) =>
        aDeckCard({ id: `bear-${index}`, name: `Bear ${index}`, cmc: 2 })
      );
      openDeck({
        targetBracket: 2,
        cards: [...twoGameChangers, ...creatures],
      });
      renderPanel();
      const details = screen.getByRole("region", { name: "Deck details" });

      expect(
        await within(details).findByText(
          "Two-card combos: not checked. The estimate was made without combo data."
        )
      ).toBeInTheDocument();
    });

    it("words the list in French", () => {
      openDeck({ targetBracket: 2, cards: twoGameChangers });
      renderPanel("fr");
      const details = screen.getByRole("region", { name: "Détails du deck" });

      const list = within(details).getByRole("region", {
        name: "Pour atteindre le Bracket 2",
      });
      expect(
        within(list).getByText("Bracket estimé de cette liste : 3.")
      ).toBeInTheDocument();
      expect(pathLines(list)[0]).toBe(
        "Le Bracket 2 n'autorise aucun Game Changer. Cette liste en a 2 : Rhystic Study et Smothering Tithe."
      );
    });

    it("shows no path for a format without brackets", () => {
      openDeck({ format: "modern", cards: twoGameChangers });
      renderPanel();
      const details = screen.getByRole("region", { name: "Deck details" });

      expect(
        within(details).queryByRole("region", { name: /To reach Bracket/ })
      ).toBeNull();
    });
  });

  describe("budget", () => {
    it("saves the budget per card the player types", async () => {
      const user = userEvent.setup();
      openDeck();
      renderPanel();
      const details = screen.getByRole("region", { name: "Deck details" });

      await user.type(
        within(details).getByRole("spinbutton", { name: "Budget per card" }),
        "2.5{Enter}"
      );

      expect(storedDeck()?.budget).toBe(2.5);
      expect(deckPatches()).toEqual([{ budget: 2.5 }]);
    });

    it("saves no limit when the player clears the budget", async () => {
      const user = userEvent.setup();
      openDeck({ budget: 5 });
      renderPanel();
      const details = screen.getByRole("region", { name: "Deck details" });

      await user.clear(
        within(details).getByRole("spinbutton", { name: "Budget per card" })
      );
      await user.tab();

      expect(storedDeck()?.budget).toBeNull();
      expect(deckPatches()).toEqual([{ budget: null }]);
    });

    it("sends nothing when the player leaves the budget as it was", async () => {
      const user = userEvent.setup();
      openDeck({ budget: 5 });
      renderPanel();
      const details = screen.getByRole("region", { name: "Deck details" });

      await user.click(
        within(details).getByRole("spinbutton", { name: "Budget per card" })
      );
      await user.keyboard("{Enter}");
      await user.tab();

      expect(deckPatches()).toEqual([]);
    });

    it("refuses a budget of zero, says why and saves nothing", async () => {
      const user = userEvent.setup();
      openDeck({ budget: 5 });
      renderPanel();
      const details = screen.getByRole("region", { name: "Deck details" });
      const budget = within(details).getByRole("spinbutton", {
        name: "Budget per card",
      });

      await user.clear(budget);
      await user.type(budget, "0{Enter}");

      expect(within(details).getByRole("alert")).toHaveTextContent(
        "Enter an amount above zero, or leave the field empty for no limit."
      );
      expect(budget).toBeInvalid();
      expect(storedDeck()?.budget).toBe(5);
      expect(deckPatches()).toEqual([]);
    });

    it("labels the budget, its unit and its error in French", async () => {
      const user = userEvent.setup();
      openDeck();
      renderPanel("fr");
      const details = screen.getByRole("region", { name: "Détails du deck" });
      const budget = within(details).getByRole("spinbutton", {
        name: "Budget par carte",
      });

      expect(budget).toHaveAccessibleDescription(
        "En dollars US. Laissez le champ vide pour ne fixer aucune limite."
      );
      await user.type(budget, "-3{Enter}");
      expect(within(details).getByRole("alert")).toHaveTextContent(
        "Saisissez un montant supérieur à zéro, ou laissez le champ vide pour ne fixer aucune limite."
      );
    });

    it("shows the saved budget again when the save fails", async () => {
      const user = userEvent.setup();
      serverStatus = 500;
      openDeck({ budget: 5 });
      renderPanel();
      const details = screen.getByRole("region", { name: "Deck details" });
      const budget = within(details).getByRole("spinbutton", {
        name: "Budget per card",
      });

      await user.clear(budget);
      await user.type(budget, "2.5{Enter}");

      await waitFor(() => expect(deckPatches()).toEqual([{ budget: 2.5 }]));
      await waitFor(() => expect(storedDeck()?.budget).toBe(5));
      expect(budget).toHaveValue(5);
    });
  });

  describe("format", () => {
    const ATRAXA = aDeckCard({
      id: "atraxa",
      name: "Atraxa, Praetors' Voice",
      typeLine: "Legendary Creature — Phyrexian Angel Horror",
      colorIdentity: ["W", "U", "B", "G"],
      category: "commander",
    });
    const SOL_RING = aDeckCard({
      id: "sol-ring",
      name: "Sol Ring",
      typeLine: "Artifact",
    });
    const LIGHTNING_BOLT = aDeckCard({
      id: "lightning-bolt",
      name: "Lightning Bolt",
      typeLine: "Instant",
      colorIdentity: ["R"],
    });
    const FORESTS = aDeckCard({
      id: "forest",
      name: "Forest",
      typeLine: "Basic Land — Forest",
      category: "land",
      quantity: 97,
    });

    /** A complete 100-card Commander deck: Atraxa and 99 cards. */
    function openCommanderDeck(): void {
      openDeck({
        commander: ATRAXA,
        cards: [SOL_RING, LIGHTNING_BOLT, FORESTS],
      });
    }

    /**
     * The problems the switch preview lists, in order, as the player reads them. The "Why?" button
     * beside one is left out: `FormatSwitchPreview.test.tsx` covers it.
     */
    function listedProblems(preview: HTMLElement): readonly string[] {
      return within(preview)
        .getAllByRole("listitem")
        .map((item) => {
          const why = within(item).queryByRole("button")?.textContent ?? "";
          return (item.textContent ?? "").replace(why, "").trim();
        });
    }

    it("switching a Commander deck to Brawl lists what breaks and removes no card", async () => {
      const user = userEvent.setup();
      bannedIn = { brawl: ["Sol Ring"] };
      openCommanderDeck();
      renderPanel();
      const details = screen.getByRole("region", { name: "Deck details" });

      await user.selectOptions(
        within(details).getByRole("combobox", { name: "Format" }),
        "Brawl"
      );
      const preview = within(details).getByRole("region", {
        name: "Switch to Brawl?",
      });

      await within(preview).findByText("Banned in Brawl: Sol Ring");
      expect(listedProblems(preview)).toEqual([
        "Deck size: 100/60, 40 cards over",
        "Outside the commander's color identity: Lightning Bolt",
        "Banned in Brawl: Sol Ring",
      ]);
      expect(storedDeck()?.format).toBe("commander");
      expect(deckPatches()).toEqual([]);

      await user.click(
        within(preview).getByRole("button", { name: "Switch to Brawl" })
      );

      expect(storedDeck()?.format).toBe("brawl");
      expect(storedDeck()?.cards).toEqual([SOL_RING, LIGHTNING_BOLT, FORESTS]);
      expect(storedDeck()?.commander).toEqual(ATRAXA);
      expect(deckPatches()).toEqual([{ format: "brawl" }]);
      expect(
        within(details).getByRole("combobox", { name: "Format" })
      ).toHaveDisplayValue("Brawl");
    });

    // Duel Commander bans some cards "as commander only" (rule 304.2, I-42 requirement 3.3).
    it("warns that Duel Commander takes the deck's commander in the main deck only", async () => {
      const user = userEvent.setup();
      bannedIn = { duel: ["Sol Ring"] };
      notAsCommanderIn = { duel: ["Atraxa, Praetors' Voice"] };
      openCommanderDeck();
      renderPanel();
      const details = screen.getByRole("region", { name: "Deck details" });

      await user.selectOptions(
        within(details).getByRole("combobox", { name: "Format" }),
        "Duel Commander"
      );
      const preview = within(details).getByRole("region", {
        name: "Switch to Duel Commander?",
      });

      await within(preview).findByText(/^Banned as a commander/);
      expect(listedProblems(preview)).toEqual([
        "Outside the commander's color identity: Lightning Bolt",
        "Banned as a commander in Duel Commander: Atraxa, Praetors' Voice",
        "Banned in Duel Commander: Sol Ring",
      ]);
    });

    it("saves nothing and shows the deck's format again when the player cancels", async () => {
      const user = userEvent.setup();
      openCommanderDeck();
      renderPanel();
      const details = screen.getByRole("region", { name: "Deck details" });
      const format = within(details).getByRole("combobox", { name: "Format" });

      await user.selectOptions(format, "Modern");
      await user.click(within(details).getByRole("button", { name: "Cancel" }));

      expect(
        within(details).queryByRole("region", { name: "Switch to Modern?" })
      ).toBeNull();
      expect(format).toHaveDisplayValue("Commander");
      expect(format).toHaveFocus();
      expect(storedDeck()?.format).toBe("commander");
      expect(deckPatches()).toEqual([]);
    });

    it("puts the previous format back and says so when the save fails", async () => {
      const user = userEvent.setup();
      serverStatus = 500;
      openCommanderDeck();
      renderPanel();
      const details = screen.getByRole("region", { name: "Deck details" });
      const format = within(details).getByRole("combobox", { name: "Format" });

      await user.selectOptions(format, "Brawl");
      await user.click(
        within(details).getByRole("button", { name: "Switch to Brawl" })
      );

      expect(await within(details).findByRole("alert")).toHaveTextContent(
        "The format could not be saved. The deck is back to Commander."
      );
      expect(deckPatches()).toEqual([{ format: "brawl" }]);
      expect(storedDeck()?.format).toBe("commander");
      expect(storedDeck()?.cards).toEqual([SOL_RING, LIGHTNING_BOLT, FORESTS]);
      expect(format).toHaveDisplayValue("Commander");
    });

    it("lists the cards over the copy limit when a Modern deck switches to Commander", async () => {
      const user = userEvent.setup();
      const bolts = { ...LIGHTNING_BOLT, quantity: 4 };
      const mountains = aDeckCard({
        id: "mountain",
        name: "Mountain",
        typeLine: "Basic Land — Mountain",
        category: "land",
        quantity: 56,
      });
      openDeck({ format: "modern", cards: [bolts, mountains] });
      renderPanel();
      const details = screen.getByRole("region", { name: "Deck details" });

      await user.selectOptions(
        within(details).getByRole("combobox", { name: "Format" }),
        "Commander"
      );
      const preview = within(details).getByRole("region", {
        name: "Switch to Commander?",
      });

      await waitFor(() =>
        expect(within(preview).queryByRole("status")).toBeNull()
      );
      expect(listedProblems(preview)).toEqual([
        "Deck size: 60/100, 40 cards short",
        "More copies than Commander allows: Lightning Bolt (4, 1 allowed)",
      ]);
      expect(
        within(preview).getByText(
          "No card is removed. The editor keeps reporting these problems until you fix them."
        )
      ).toBeInTheDocument();
    });

    // Rule 906.13 (https://oathbreakermtg.org/rules/, read 2026-12-23).
    it("says that the companion does not work before a Brawl deck switches to Oathbreaker", async () => {
      const user = userEvent.setup();
      openDeck({
        format: "brawl",
        companion: aDeckCard({ id: "lurrus", name: "Lurrus of the Dream-Den" }),
      });
      renderPanel();
      const details = screen.getByRole("region", { name: "Deck details" });

      await user.selectOptions(
        within(details).getByRole("combobox", { name: "Format" }),
        "Oathbreaker"
      );

      expect(
        listedProblems(
          within(details).getByRole("region", {
            name: "Switch to Oathbreaker?",
          })
        )
      ).toContain(
        "No companion works in Oathbreaker: abilities that refer to cards outside the game do nothing there (rule 906.13). The card can still be played in the deck."
      );
    });

    it("says nothing breaks when the deck already follows the new format", async () => {
      const user = userEvent.setup();
      openDeck({
        format: "modern",
        cards: [
          aDeckCard({
            id: "island",
            name: "Island",
            typeLine: "Basic Land — Island",
            quantity: 60,
          }),
        ],
      });
      renderPanel();
      const details = screen.getByRole("region", { name: "Deck details" });

      await user.selectOptions(
        within(details).getByRole("combobox", { name: "Format" }),
        "Pioneer"
      );
      const preview = within(details).getByRole("region", {
        name: "Switch to Pioneer?",
      });

      expect(
        await within(preview).findByText(
          "Nothing breaks: the deck already follows the rules of Pioneer."
        )
      ).toBeInTheDocument();
      expect(within(preview).queryAllByRole("listitem")).toHaveLength(0);
    });

    it("says the ban list could not be loaded and still lists what it can check", async () => {
      const user = userEvent.setup();
      openCommanderDeck();
      renderPanel();
      vi.mocked(fetch).mockImplementation(async (input) => {
        const url = new URL(String(input), "http://localhost");
        return url.pathname === "/cards/search"
          ? Response.json({ object: "error" }, { status: 500 })
          : Response.json({});
      });
      const details = screen.getByRole("region", { name: "Deck details" });

      await user.selectOptions(
        within(details).getByRole("combobox", { name: "Format" }),
        "Brawl"
      );
      const preview = within(details).getByRole("region", {
        name: "Switch to Brawl?",
      });

      await waitFor(() =>
        expect(within(preview).getByRole("status")).toHaveTextContent(
          "The Brawl ban list could not be loaded, so banned cards are not listed."
        )
      );
      expect(listedProblems(preview)).toEqual([
        "Deck size: 100/60, 40 cards over",
        "Outside the commander's color identity: Lightning Bolt",
      ]);
    });

    it("groups the Commander variants apart from the constructed formats, named from the French catalogue", () => {
      openDeck();
      renderPanel("fr");
      const details = screen.getByRole("region", { name: "Détails du deck" });
      const format = within(details).getByRole("combobox", { name: "Format" });

      const optionsIn = (group: string) =>
        within(within(format).getByRole("group", { name: group }))
          .getAllByRole("option")
          .map((option) => option.textContent);
      expect(
        within(format)
          .getAllByRole("group")
          .map((group) => group.getAttribute("label"))
      ).toEqual(["Variantes de Commander", "Formats construits"]);
      expect(optionsIn("Variantes de Commander")).toEqual([
        "Commander",
        "Duel Commander",
        "Brawl",
        "Oathbreaker",
      ]);
      expect(optionsIn("Formats construits")).toEqual([
        "Standard",
        "Pioneer",
        "Modern",
        "Legacy",
        "Vintage",
        "Pauper",
      ]);
      expect(format).toHaveDisplayValue("Commander");
    });

    it("keeps a guest deck's new format in this browser and sends nothing", async () => {
      const user = userEvent.setup();
      useDeckStore.setState({
        decks: {
          [GUEST_DECK_ID]: {
            ...createGuestDeck(),
            commander: ATRAXA,
            cards: [SOL_RING, LIGHTNING_BOLT, FORESTS],
          },
        },
        activeDeckId: GUEST_DECK_ID,
      });
      renderWithProviders(<BuilderDeckDetails deckId={GUEST_DECK_ID} />);
      const details = screen.getByRole("region", { name: "Deck details" });

      await user.selectOptions(
        within(details).getByRole("combobox", { name: "Format" }),
        "Oathbreaker"
      );
      await user.click(
        within(details).getByRole("button", { name: "Switch to Oathbreaker" })
      );

      expect(useDeckStore.getState().decks[GUEST_DECK_ID]?.format).toBe(
        "oathbreaker"
      );
      expect(loadGuestDeck()?.format).toBe("oathbreaker");
      expect(loadGuestDeck()?.cards).toHaveLength(3);
      expect(sent.filter(({ method }) => method === "PATCH")).toEqual([]);
    });
  });

  // I-15 slice 2: the Rule 0 sheet shows I-77's estimate beside the declared
  // speed, never as a final number while the combo floor is unchecked (I-77 4.3).
  describe("calculated bracket on the Rule 0 sheet", () => {
    /** Two Game Changers and eight bears: ten names, so the combo lookup runs. */
    const tenCards = [
      ...["Rhystic Study", "Smothering Tithe"].map((name) =>
        aDeckCard({ id: name, name, cmc: 3, isGameChanger: true })
      ),
      ...Array.from({ length: 8 }, (_, index) =>
        aDeckCard({ id: `bear-${index}`, name: `Bear ${index}`, cmc: 2 })
      ),
    ];

    /** Opens the deck's Rule 0 sheet and waits for its form. */
    async function openRuleZeroSheet(details: HTMLElement): Promise<void> {
      const user = userEvent.setup();
      await user.click(
        within(details).getByRole("button", { name: "Rule 0 sheet" })
      );
      await within(details).findByRole("button", { name: "Save sheet" });
    }

    /** The calculated column of the open sheet. */
    function calculatedColumn(details: HTMLElement): HTMLElement {
      return within(details).getByRole("complementary", {
        name: "Calculated bracket",
      });
    }

    it("says the calculated bracket does not count combos yet while the lookup has not answered", async () => {
      combosStatus = "pending";
      openDeck({ targetBracket: 2, cards: tenCards });
      renderPanel();
      const details = screen.getByRole("region", { name: "Deck details" });

      await openRuleZeroSheet(details);

      const column = calculatedColumn(details);
      expect(column).toHaveTextContent("Bracket 3");
      expect(column).toHaveTextContent(
        "Two-card combos: still being checked. The estimate does not count them yet."
      );
    });

    it("says the calculated bracket was made without combo data once the lookup fails", async () => {
      combosStatus = 503;
      openDeck({ targetBracket: 2, cards: tenCards });
      renderPanel();
      const details = screen.getByRole("region", { name: "Deck details" });

      await openRuleZeroSheet(details);

      expect(
        await within(calculatedColumn(details)).findByText(
          "Two-card combos: not checked. The estimate was made without combo data."
        )
      ).toBeInTheDocument();
      expect(calculatedColumn(details)).toHaveTextContent("Bracket 3");
    });

    it("shows a complete estimate as Bracket N, linked to the list that explains it", async () => {
      openDeck({ targetBracket: 2, cards: tenCards });
      renderPanel();
      const details = screen.getByRole("region", { name: "Deck details" });

      await openRuleZeroSheet(details);

      const column = calculatedColumn(details);
      await waitFor(() =>
        expect(column).not.toHaveTextContent(/Two-card combos/)
      );
      expect(column).toHaveTextContent("Bracket 3");
      expect(
        within(column).getByRole("link", {
          name: "How this estimate was reached",
        })
      ).toHaveAttribute("href", "#bracket-estimate");
      expect(
        within(details).getByRole("region", { name: "To reach Bracket 2" })
      ).toHaveAttribute("id", "bracket-estimate");
    });

    it("shows no calculated column and no estimate link for a format without brackets", async () => {
      openDeck({ format: "brawl", cards: tenCards });
      renderPanel();
      const details = screen.getByRole("region", { name: "Deck details" });

      await openRuleZeroSheet(details);

      expect(
        within(details).queryByRole("complementary", {
          name: "Calculated bracket",
        })
      ).toBeNull();
      expect(
        within(details).queryByRole("link", {
          name: "How this estimate was reached",
        })
      ).toBeNull();
    });

    it("leaves the sheet out of a format without a commander", () => {
      openDeck({ format: "modern", cards: tenCards });
      renderPanel();

      expect(
        screen.queryByRole("button", { name: "Rule 0 sheet" })
      ).toBeNull();
    });

    // The column is computed in the browser, so a failing sheet API (a 500,
    // as when the sheet table is missing) must cost the sheet only, never
    // the panel or the estimate it shows. QA probed it for #1999; this pins it.
    it("keeps the details panel and its bracket estimate when the Rule 0 sheet API fails", async () => {
      ruleZeroStatus = 500;
      openDeck({ targetBracket: 2, cards: tenCards });
      renderPanel();
      const details = screen.getByRole("region", { name: "Deck details" });
      const toggle = within(details).getByRole("button", {
        name: "Rule 0 sheet",
      });

      await userEvent.setup().click(toggle);
      await waitFor(() =>
        expect(
          within(details).queryByText("Loading the rule 0 sheet")
        ).toBeNull()
      );

      expect(screen.getByRole("region", { name: "Deck details" })).toBe(
        details
      );
      expect(toggle).toHaveAttribute("aria-expanded", "true");
      expect(
        within(details).getByRole("region", { name: "To reach Bracket 2" })
      ).toHaveTextContent("Estimated bracket of this list: 3");
      expect(
        within(details).queryByRole("button", { name: "Save sheet" })
      ).toBeNull();
      expect(
        within(details).queryByRole("complementary", {
          name: "Calculated bracket",
        })
      ).toBeNull();
    });
  });

  describe("theme", () => {
    it("opens the Theme panel on the builder's deck, a guest deck included, and sends nothing", async () => {
      const user = userEvent.setup();
      useDeckStore.setState({
        decks: {
          [GUEST_DECK_ID]: {
            ...createGuestDeck(),
            cards: [
              aDeckCard({
                id: "shivan",
                name: "Shivan Dragon",
                typeLine: "Creature — Dragon",
              }),
              aDeckCard({
                id: "sol-ring",
                name: "Sol Ring",
                typeLine: "Artifact",
              }),
            ],
          },
        },
        activeDeckId: GUEST_DECK_ID,
      });
      renderWithProviders(<BuilderDeckDetails deckId={GUEST_DECK_ID} />);
      const details = screen.getByRole("region", { name: "Deck details" });

      await user.click(within(details).getByRole("button", { name: "Theme" }));
      await user.type(
        await within(details).findByRole("textbox", {
          name: "Value of handle 1",
        }),
        "Dragon"
      );

      expect(
        within(details).getByText("1 of 2 cards on theme")
      ).toBeInTheDocument();
      expect(sent).toEqual([]);
    });
  });
});
