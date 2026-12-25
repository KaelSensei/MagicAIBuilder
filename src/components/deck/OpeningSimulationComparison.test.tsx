/**
 * The simulated opening hands of a deck beside one of its saved versions (I-21 slice 5): choosing
 * the version, the figures of both lists on the same seed, a difference named only when the run
 * can vouch for it, and what a player reads when there is no version or it cannot be read.
 * MSW serves the two snapshot routes; any other request, a write included, fails the test.
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { GUEST_DECK_ID } from "@/lib/deck/guest-deck";
import type { Deck, DeckCard } from "@/lib/deck/types";
import { startComparison } from "@/lib/playtest/opening-simulation/compare-openings";
import { readLibrary } from "@/lib/playtest/opening-simulation/simulated-library";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { setupMsw } from "@/test/msw";
import { renderWithProviders, type TestLocale } from "@/test/render";
// Loaded with the file, so the slot's own dynamic import answers at once.
import "./OpeningSimulationPanel";
import { OpeningSimulationSlot } from "./OpeningSimulationSlot";
import { SnapshotsPanel } from "./SnapshotsPanel";

const LIST_URL = "/api/decks/deck-1/snapshots";
const VERSION_URL = `${LIST_URL}/snapshot-1`;

const forests = (quantity: number) =>
  aDeckCard({
    id: "forest",
    name: "Forest",
    typeLine: "Basic Land — Forest",
    oracleText: "({T}: Add {G}.)",
    category: "land",
    quantity,
  });

const elves = (quantity: number, overrides: Partial<DeckCard> = {}) =>
  aDeckCard({
    id: "elf",
    name: "Elf",
    typeLine: "Creature — Elf",
    category: "creature",
    manaCost: "{1}{G}",
    cmc: 2,
    quantity,
    ...overrides,
  });

/** The deck as it is now: 40 lands. */
const DECK = aDeck({ cards: [forests(40), elves(59)] });

const VERSION = {
  id: "snapshot-1",
  name: "Before the cuts",
  commander: null,
  cardCount: 99,
  createdAt: "2026-12-01T12:00:00.000Z",
};

/** A deck's rows as the snapshot route answers them. */
function savedCards(...cards: readonly DeckCard[]) {
  return cards.map((card) => ({
    name: card.name,
    quantity: card.quantity,
    colorIdentity: [],
    scryfallId: card.scryfallId,
    manaCost: card.manaCost,
    cmc: card.cmc,
    typeLine: card.typeLine,
    oracleText: card.oracleText,
    imageUri: "",
    category: card.category,
    isCommander: false,
    isPartner: false,
  }));
}

const server = setupMsw(
  http.get(LIST_URL, () => HttpResponse.json([VERSION])),
  http.get(VERSION_URL, () =>
    HttpResponse.json({
      name: VERSION.name,
      cards: savedCards(forests(30), elves(69)),
    })
  )
);

/** Serves a version that holds these cards, for the rest of the test. */
function serveVersion(...cards: readonly DeckCard[]): void {
  server.use(
    http.get(VERSION_URL, () =>
      HttpResponse.json({ name: VERSION.name, cards: savedCards(...cards) })
    )
  );
}

async function open(deck: Deck = DECK, locale: TestLocale = "en") {
  const user = userEvent.setup();
  const view = renderWithProviders(<OpeningSimulationSlot deck={deck} />, {
    locale,
  });
  await user.click(screen.getByRole("button", { expanded: false }));
  return { user, ...view };
}

type User = ReturnType<typeof userEvent.setup>;

const versionField = () =>
  screen.findByRole("combobox", { name: "Compare with" });

const runButton = () =>
  screen.getByRole("button", { name: "Run the simulation" });

async function chooseVersion(user: User) {
  await user.selectOptions(await versionField(), VERSION.id);
  await waitFor(() => expect(runButton()).toBeEnabled());
}

async function compareWith(user: User, seed: string) {
  const field = screen.getByRole("textbox", { name: "Seed" });
  await user.clear(field);
  await user.type(field, seed);
  await user.click(runButton());
  await waitFor(
    () =>
      expect(screen.getByRole("status")).toHaveTextContent(
        `10,000 games simulated with seed ${seed} for each of the two lists.`
      ),
    { timeout: 10_000 }
  );
}

/** The two rows of a figure: both lists' shares, then the gap. */
function figureOf(table: string, name: string): HTMLElement {
  const header = within(screen.getByRole("table", { name: table })).getByRole(
    "rowheader",
    { name }
  );
  const group = header.closest("tbody");
  if (group === null) throw new Error(`${name} is not in a row group`);
  return group;
}

const percent = new Intl.NumberFormat("en", {
  style: "percent",
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

/** What the comparison finds, played here without the screen. */
function reportOf(deck: Deck, version: Deck, seed: number) {
  const [current, saved] = [deck, version].map((list) => readLibrary(list));
  if (current.kind !== "ready" || saved.kind !== "ready")
    throw new Error("both lists should be ready");
  const comparison = startComparison({
    library: current.library,
    version: saved.library,
    policy: "lands",
    seed,
  });
  comparison.play(10_000);
  return comparison.report();
}

describe("comparing a deck with a saved version", () => {
  it("offers the deck alone first, then each version by its name and day", async () => {
    await open();
    const field = await versionField();
    expect(field).toHaveDisplayValue("Nothing: this deck alone");
    expect(
      within(field).getByRole("option", {
        name: "Before the cuts (Dec 1, 2026)",
      })
    ).toBeInTheDocument();
  });

  it("shows both lists' figures and calls ten lands more a difference", async () => {
    const { user } = await open();
    await chooseVersion(user);
    await compareWith(user, "42");
    const { figures } = reportOf(
      DECK,
      aDeck({ cards: [forests(30), elves(69)] }),
      42
    );
    const turn5 = figures.find(
      ({ figure }) => figure.kind === "land-drop" && figure.turn === 5
    );
    if (!turn5) throw new Error("turn 5 is always compared");
    const points = (turn5.difference.gap * 100).toFixed(1);
    const [current, version, gap] = within(
      figureOf(
        "A land to play every turn, side by side",
        "Turn 5: at least 5 lands"
      )
    ).getAllByRole("cell");
    expect(current).toHaveTextContent(percent.format(turn5.current.share));
    expect(version).toHaveTextContent(percent.format(turn5.version.share));
    expect(gap).toHaveTextContent(
      `More often with this deck: +${points} points (between +`
    );
    expect(
      screen.getByText(
        /^This deck differs from “Before the cuts” on \d+ figures out of 11\./
      )
    ).toBeVisible();
  });

  it("does not call a small gap a difference, and says how many games it would take", async () => {
    // One spell fewer changes the odds of a land by a fraction of a point.
    serveVersion(forests(40), elves(58));
    const { user } = await open();
    await chooseVersion(user);
    await compareWith(user, "42");
    expect(
      screen.getByText(
        "This run can see no difference between this deck and “Before the cuts”."
      )
    ).toBeVisible();
    expect(
      screen.getAllByText(/^No difference this run can see \(between/)
    ).toHaveLength(11);
    expect(
      screen.getAllByText(
        /^A gap this size takes (about|more than) [\d,]+ games to confirm$/
      )[0]
    ).toBeVisible();
    expect(screen.queryByText(/(More|Less) often with this deck/)).toBeNull();
  });

  it("says that two lists are the same to the simulation instead of showing equal figures", async () => {
    serveVersion(forests(40), elves(59, { name: "Another Elf" }));
    const { user } = await open();
    await chooseVersion(user);
    await compareWith(user, "42");
    expect(screen.getByText(/are the same list/)).toBeVisible();
    expect(
      screen.queryByRole("table", { name: /side by side/ })
    ).not.toBeInTheDocument();
  });

  it("gives the same comparison again with the same seed", async () => {
    const { user } = await open();
    await chooseVersion(user);
    const figures = () =>
      screen.getAllByRole("table").map((table) => table.textContent);
    await compareWith(user, "42");
    const first = figures();
    await compareWith(user, "43");
    expect(figures()).not.toEqual(first);
    await compareWith(user, "42");
    expect(figures()).toEqual(first);
  });

  it("names the colour only one list asks for", async () => {
    serveVersion(
      forests(30),
      elves(68),
      elves(1, { id: "drake", name: "Drake", manaCost: "{U}" })
    );
    const { user } = await open();
    await chooseVersion(user);
    await compareWith(user, "42");
    expect(screen.getByText(/^Not compared: Blue\./)).toBeVisible();
  });

  it("plays both lists by the rule and at the table chosen, and says when a choice changed since", async () => {
    const { user } = await open();
    await user.selectOptions(
      await screen.findByRole("combobox", { name: "Keep rule" }),
      "Bracket 4: High-Power"
    );
    await user.selectOptions(
      screen.getByRole("combobox", { name: "Players" }),
      "Two"
    );
    await chooseVersion(user);
    await compareWith(user, "42");
    expect(
      screen.getByText(
        "Played by the keep rule “Bracket 4: High-Power”, with two players."
      )
    ).toBeVisible();
    // A two-player game has no second hand of seven (CR 103.5c).
    expect(
      screen.queryByRole("rowheader", { name: /free mulligan included/ })
    ).not.toBeInTheDocument();
    const changed = /not played with the settings chosen above/;
    expect(screen.queryByText(changed)).not.toBeInTheDocument();
    await user.selectOptions(await versionField(), "Nothing: this deck alone");
    expect(screen.getByText(changed)).toBeVisible();
  });

  it("speaks French on a French page", async () => {
    const { user } = await open(DECK, "fr");
    await user.selectOptions(
      await screen.findByRole("combobox", { name: "Comparer avec" }),
      VERSION.id
    );
    const run = screen.getByRole("button", { name: "Lancer la simulation" });
    await waitFor(() => expect(run).toBeEnabled());
    await user.click(run);
    const headers = await screen.findAllByRole("columnheader", {
      name: "Version sauvegardée",
    });
    expect(headers[0]).toBeVisible();
    expect(
      screen.getAllByText(/^Plus souvent avec ce deck : \+/)[0]
    ).toBeVisible();
  });
});

describe("a comparison that cannot be made", () => {
  it("tells a deck without versions how to make one, and still simulates it alone", async () => {
    server.use(http.get(LIST_URL, () => HttpResponse.json([])));
    await open();
    expect(
      await screen.findByText(/Press Save in History, on this page/)
    ).toBeVisible();
    expect(runButton()).toBeEnabled();
  });

  it("offers a version as soon as the History panel has saved it", async () => {
    const saved: (typeof VERSION)[] = [];
    server.use(
      http.get(LIST_URL, () => HttpResponse.json(saved)),
      http.post(LIST_URL, () => {
        saved.push(VERSION);
        return HttpResponse.json(VERSION, { status: 201 });
      })
    );
    const user = userEvent.setup();
    renderWithProviders(
      <>
        <SnapshotsPanel deckId="deck-1" currentDeck={DECK} />
        <OpeningSimulationSlot deck={DECK} />
      </>
    );
    await user.click(
      screen.getByRole("button", { name: "Simulated Opening Hands" })
    );
    await screen.findByText(/This deck has no saved version/);
    await user.click(screen.getByRole("button", { name: "Save" }));
    await user.type(
      screen.getByRole("textbox", { name: "Snapshot name" }),
      `${VERSION.name}{Enter}`
    );
    expect(
      within(await versionField()).getByRole("option", {
        name: /Before the cuts/,
      })
    ).toBeInTheDocument();
  });

  it("asks a guest to sign in, and asks the server for nothing", async () => {
    await open({ ...DECK, id: GUEST_DECK_ID });
    expect(await screen.findByText(/^Sign in to compare/)).toBeVisible();
    expect(runButton()).toBeEnabled();
  });

  it("asks to sign in again once the session has ended", async () => {
    server.use(
      http.get(LIST_URL, () => HttpResponse.json({}, { status: 401 }))
    );
    await open();
    expect(await screen.findByText(/^Sign in to compare/)).toBeVisible();
  });

  it("offers Try again when the versions do not load", async () => {
    server.use(
      http.get(LIST_URL, () => HttpResponse.json({}, { status: 500 }), {
        once: true,
      })
    );
    const { user } = await open();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Could not load the saved versions."
    );
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await versionField()).toBeVisible();
  });

  it("offers Try again when the version chosen does not load", async () => {
    server.use(
      http.get(VERSION_URL, () => HttpResponse.json({}, { status: 500 }), {
        once: true,
      })
    );
    const { user } = await open();
    await user.selectOptions(await versionField(), VERSION.id);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Could not load this version."
    );
    expect(runButton()).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(runButton()).toBeEnabled());
  });

  it("says that the version was deleted, and lets the deck run alone again", async () => {
    server.use(
      http.get(VERSION_URL, () => HttpResponse.json({}, { status: 404 }))
    );
    const { user } = await open();
    await user.selectOptions(await versionField(), VERSION.id);
    expect(await screen.findByText(/^This version was deleted/)).toBeVisible();
    expect(runButton()).toBeDisabled();
    await user.selectOptions(await versionField(), "Nothing: this deck alone");
    expect(runButton()).toBeEnabled();
  });

  it.each([
    { cards: [], says: /has no card in its main deck/ },
    { cards: [elves(60)], says: /No card of this version counts as a land/ },
    { cards: [forests(5)], says: /too few cards to draw through turn 5/ },
  ])("says what the version lacks: $says", async ({ cards, says }) => {
    serveVersion(...cards);
    const { user } = await open();
    await user.selectOptions(await versionField(), VERSION.id);
    expect(await screen.findByText(says)).toBeVisible();
    expect(runButton()).toBeDisabled();
  });
});
