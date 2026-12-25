/**
 * The Stats panel's simulated opening hands (I-21 slices 2 to 4): closed until the player opens
 * them, then a seeded run whose figures come back with the same seed, the range of each figure,
 * the keep rule and the table it is played by, and what the simulation assumes. Real timers: a run
 * lasts a fraction of a second.
 */
import {
  act,
  fireEvent,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { describe, expect, it, vi } from "vitest";
import { onDemandPart } from "@/lib/async/on-demand-part";
import {
  aChunkLoadError,
  controlledImport,
} from "@/lib/async/testing/controlled-import";
import {
  addedRow,
  SHATTERSKULL_SMASHING,
} from "@/lib/deck/fixtures/land-shape-cards";
import type { TableSize } from "@/lib/deck/cards-drawn";
import type { Deck, DeckCard } from "@/lib/deck/types";
import { logger } from "@/lib/logger";
import type { KeepPolicy } from "@/lib/playtest/opening-simulation/keep-policy";
import { startOpenings } from "@/lib/playtest/opening-simulation/play-openings";
import { readLibrary } from "@/lib/playtest/opening-simulation/simulated-library";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { setupMsw } from "@/test/msw";
import { renderWithProviders, type TestLocale } from "@/test/render";
import { OpeningSimulationPanel } from "./OpeningSimulationPanel";
import { OpeningSimulationSlot } from "./OpeningSimulationSlot";

// The deck has no saved version here; `OpeningSimulationComparison.test.tsx` covers those.
setupMsw(http.get("/api/decks/deck-1/snapshots", () => HttpResponse.json([])));

const FORESTS = aDeckCard({
  id: "forest",
  name: "Forest",
  typeLine: "Basic Land — Forest",
  oracleText: "({T}: Add {G}.)",
  category: "land",
  quantity: 36,
});

const ELVES = aDeckCard({
  id: "elf",
  name: "Elf",
  typeLine: "Creature — Elf",
  category: "creature",
  manaCost: "{1}{G}",
  cmc: 2,
  quantity: 63,
});

/** A 99-card library with 36 lands, whose spells ask for green. */
const DECK = aDeck({ cards: [FORESTS, ELVES], targetBracket: 2 });

const withCards = (...cards: readonly DeckCard[]) =>
  aDeck({ cards: [...cards] });

type User = ReturnType<typeof userEvent.setup>;

/** Renders the slot and opens it. */
async function open(deck: Deck, locale: TestLocale = "en") {
  const user = userEvent.setup();
  const view = renderWithProviders(<OpeningSimulationSlot deck={deck} />, {
    locale,
  });
  await user.click(screen.getByRole("button", { expanded: false }));
  return { user, ...view };
}

async function typeSeed(user: User, seed: string) {
  const field = await screen.findByRole("textbox", { name: "Seed" });
  await user.clear(field);
  await user.type(field, seed);
}

async function runWith(user: User, seed: string) {
  await typeSeed(user, seed);
  await user.click(screen.getByRole("button", { name: "Run the simulation" }));
  await waitFor(
    () =>
      expect(screen.getByRole("status")).toHaveTextContent(
        `10,000 games simulated with seed ${seed}.`
      ),
    { timeout: 10_000 }
  );
}

/** The text of every row of a table, found by its caption. */
function rowsOf(caption: string): readonly (string | null)[] {
  return within(screen.getByRole("table", { name: caption }))
    .getAllByRole("row")
    .map((row) => row.textContent);
}

const allFigures = () => screen.getAllByRole("table").map((t) => t.textContent);

const percent = new Intl.NumberFormat("en", {
  style: "percent",
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

/** What a seed's run finds, played here without the screen. */
function reportOf(
  deck: Deck,
  seed: number,
  policy: KeepPolicy = "lands",
  table?: TableSize
) {
  const reading = readLibrary(deck, table);
  if (reading.kind !== "ready") throw new Error(reading.reason);
  const simulation = startOpenings({ library: reading.library, policy, seed });
  simulation.play(10_000);
  return simulation.report();
}

describe("OpeningSimulationSlot", () => {
  it("is a closed section under a heading until the player opens it", async () => {
    const user = userEvent.setup();
    renderWithProviders(<OpeningSimulationSlot deck={DECK} />);
    const heading = screen.getByRole("heading", {
      level: 3,
      name: "Simulated Opening Hands",
    });
    const button = within(heading).getByRole("button", { expanded: false });
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    await user.click(button);
    expect(await screen.findByRole("textbox", { name: "Seed" })).toBeVisible();
    expect(button).toHaveAttribute("aria-expanded", "true");
  });

  it("offers Try again when its code does not load", async () => {
    vi.spyOn(logger, "error").mockImplementation(() => undefined);
    vi.spyOn(logger, "warn").mockImplementation(() => undefined);
    const chunk = controlledImport<typeof OpeningSimulationPanel>();
    const code = onDemandPart("OpeningSimulationPanel", chunk.importCode);
    const user = userEvent.setup();
    renderWithProviders(<OpeningSimulationSlot deck={DECK} code={code} />);
    await user.click(screen.getByRole("button", { expanded: false }));
    expect(screen.getByRole("status")).toHaveTextContent(
      "Loading the simulation…"
    );
    await act(async () => chunk.calls[0].reject(aChunkLoadError()));
    await user.click(await screen.findByRole("button", { name: "Try again" }));
    await act(async () => chunk.calls[1].resolve(OpeningSimulationPanel));
    expect(await screen.findByRole("textbox", { name: "Seed" })).toBeVisible();
  });
});

describe("a run of the simulation", () => {
  it("starts from a seed already drawn, and draws another on request", async () => {
    const { user } = await open(DECK);
    const field = await screen.findByRole("textbox", { name: "Seed" });
    const first = field.getAttribute("value");
    expect(first).toMatch(/^\d{1,6}$/);
    await user.click(screen.getByRole("button", { name: "New seed" }));
    expect(field.getAttribute("value")).toMatch(/^\d{1,6}$/);
    expect(field).not.toHaveValue(first);
  });

  it("shows how often each hand is kept, with its range and the hands behind it", async () => {
    const { user } = await open(DECK);
    await runWith(user, "42");
    const { hands } = reportOf(DECK, 42);
    const first = hands[0].kept;
    if (first === null) throw new Error("the first hand is always dealt");
    const rows = rowsOf("Hands kept");
    expect(rows).toHaveLength(5);
    expect(rows[1]).toBe(
      `First seven cards10,000 hands dealt${percent.format(first.share)}${percent.format(first.low)} to ${percent.format(first.high)}`
    );
    expect(rows[2]).toContain("Second seven cards, after the free mulligan");
    expect(rows[3]).toContain("6 cards");
    expect(rows[4]).toMatch(/^5 cards.*Always kept$/);
  });

  it("shows the land drops and each colour on turns 2 to 5", async () => {
    const { user } = await open(DECK);
    await runWith(user, "42");
    const report = reportOf(DECK, 42);
    const drops = rowsOf("A land to play every turn").slice(1);
    expect(drops).toHaveLength(4);
    for (const [index, { turn, share }] of report.landDrops.entries())
      expect(drops[index]).toContain(
        `Turn ${turn}: at least ${turn} lands${percent.format(share?.share ?? Number.NaN)}`
      );
    const colours = screen.getByRole("table", {
      name: "A land for each color",
    });
    expect(
      within(colours).getByRole("rowheader", { name: "Green" })
    ).toBeVisible();
    expect(
      within(colours).getAllByRole("rowheader", { name: /^Turn [2-5]$/ })
    ).toHaveLength(4);
  });

  it("gives the same figures again with the same seed, and others with another", async () => {
    const { user } = await open(DECK);
    await runWith(user, "42");
    const first = allFigures();
    await runWith(user, "43");
    expect(allFigures()).not.toEqual(first);
    await runWith(user, "42");
    expect(allFigures()).toEqual(first);
  });

  it("runs on Enter in the seed field", async () => {
    const { user } = await open(DECK);
    await typeSeed(user, "42{Enter}");
    expect(
      await screen.findByRole("table", { name: "Hands kept" })
    ).toBeVisible();
  });

  it("refuses a seed that is not a whole number, and says what to enter", async () => {
    const { user } = await open(DECK);
    await typeSeed(user, "4.2{Enter}");
    const field = screen.getByRole("textbox", { name: "Seed" });
    expect(field).toBeInvalid();
    expect(field).toHaveAccessibleDescription(
      /Enter a whole number from 0 to 4,294,967,295\./
    );
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
  });

  it("stops when the panel closes: opened again, it holds no result", async () => {
    const { user } = await open(DECK);
    await typeSeed(user, "42");
    const button = screen.getByRole("button", {
      name: "Simulated Opening Hands",
    });
    const shuffles = vi.spyOn(Math, "imul");
    // A run plays in timer tasks and none runs between these two presses, so
    // it is under way when the panel closes, on a slow machine too.
    fireEvent.click(screen.getByRole("button", { name: "Run the simulation" }));
    expect(screen.getByRole("status")).toHaveTextContent("Simulating…");
    fireEvent.click(button);
    shuffles.mockClear();
    await new Promise((resolve) => setTimeout(resolve, 100));
    // The seeded generator mixes every word with Math.imul: none after the panel closed.
    expect(shuffles).not.toHaveBeenCalled();
    shuffles.mockRestore();
    await user.click(button);
    expect(await screen.findByRole("textbox", { name: "Seed" })).toBeVisible();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("says that the figures are the old deck's once the deck changes", async () => {
    const { user, rerender } = await open(DECK);
    await runWith(user, "42");
    const stale = /The deck has changed since this run/;
    const sameCards = aDeck({ cards: [ELVES, FORESTS], name: "Renamed" });
    rerender(<OpeningSimulationSlot deck={sameCards} />);
    expect(screen.queryByText(stale)).not.toBeInTheDocument();
    rerender(
      <OpeningSimulationSlot
        deck={withCards({ ...FORESTS, quantity: 37 }, ELVES)}
      />
    );
    expect(screen.getByText(stale)).toBeVisible();
    expect(screen.getByRole("table", { name: "Hands kept" })).toBeVisible();
  });
});

/** The first seven's row, as its run without the screen gives it. */
function firstSevenRow(...run: Parameters<typeof reportOf>): string {
  const { kept } = reportOf(...run).hands[0];
  if (kept === null) throw new Error("the first hand is always dealt");
  return `First seven cards10,000 hands dealt${percent.format(kept.share)}${percent.format(kept.low)} to ${percent.format(kept.high)}`;
}

describe("the keep rule and the table", () => {
  const keepRule = () => screen.findByRole("combobox", { name: "Keep rule" });

  it("offers the 2 to 5 lands first, then each bracket's rule, and marks the deck's own", async () => {
    await open(aDeck({ ...DECK, targetBracket: 3 }));
    const field = await keepRule();
    expect(field).toHaveDisplayValue("2 to 5 lands");
    expect(
      within(field)
        .getAllByRole("option")
        .map((option) => option.textContent)
    ).toEqual([
      "2 to 5 lands",
      "Bracket 1: Exhibition",
      "Bracket 2: Battlecruiser",
      "Bracket 3: Clash (this deck’s target)",
      "Bracket 4: High-Power",
      "Bracket 5: Unlimited",
    ]);
  });

  it("plays by the rule chosen, and names it beside the figures", async () => {
    const { user } = await open(DECK);
    await user.selectOptions(await keepRule(), "Bracket 1: Exhibition");
    await runWith(user, "42");
    expect(rowsOf("Hands kept")[1]).toBe(firstSevenRow(DECK, 42, 1));
    expect(
      screen.getByText(
        "Played by the keep rule “Bracket 1: Exhibition”, with more than two players."
      )
    ).toBeVisible();
  });

  it("says so once the rule chosen is not the one the figures were played by", async () => {
    const { user } = await open(DECK);
    await runWith(user, "42");
    const changed = /not played with the settings chosen above/;
    expect(screen.queryByText(changed)).not.toBeInTheDocument();
    await user.selectOptions(await keepRule(), "Bracket 4: High-Power");
    expect(screen.getByText(changed)).toBeVisible();
    expect(
      screen.getByText(/Played by the keep rule “2 to 5 lands”/)
    ).toBeVisible();
    await user.selectOptions(await keepRule(), "2 to 5 lands");
    expect(screen.queryByText(changed)).not.toBeInTheDocument();
  });

  it("takes the free mulligan away from a Commander game for two", async () => {
    // CR 103.5c frees the first mulligan of multiplayer games.
    const { user } = await open(DECK);
    const players = await screen.findByRole("combobox", { name: "Players" });
    expect(players).toHaveDisplayValue("More than two");
    await runWith(user, "42");
    await user.selectOptions(players, "Two");
    expect(
      screen.getByText(/not played with the settings chosen above/)
    ).toBeVisible();
    // The deck itself has not changed.
    expect(
      screen.queryByText(/The deck has changed since this run/)
    ).not.toBeInTheDocument();
    expect(
      screen.getByText(/^Each mulligan draws seven new cards/)
    ).toBeVisible();
    await runWith(user, "42");
    const rows = rowsOf("Hands kept");
    expect(rows).toHaveLength(4);
    expect(rows[1]).toBe(firstSevenRow(DECK, 42, "lands", "two-player"));
    expect(rows[2]).toContain("6 cards");
    expect(screen.getByText(/, with two players\.$/)).toBeVisible();
  });

  it("states a bracket's rule as the lands a hand is kept with, and where it comes from", async () => {
    const { user } = await open(DECK);
    await user.selectOptions(await keepRule(), "Bracket 3: Clash");
    expect(rowsOf("Lands a hand of seven is kept with")).toEqual([
      "Cheap ramp in handFirst sevenAfter the free mulligan",
      "Nonenever kept3 or 4",
      "One2, 3, or 42, 3, 4, or 5",
      "Two or more1, 2, 3, or 41, 2, 3, or 4",
    ]);
    expect(screen.getByText(/our opening-hands guide/)).toBeVisible();
    expect(screen.getByText(/no opponent and no colors/)).toBeVisible();
    expect(screen.getByText(/kept with 2 to 4 lands/)).toHaveTextContent(
      "Frank Karsten’s rule for six cards"
    );
    expect(
      screen.queryByText(/kept with 2 to 5 lands/)
    ).not.toBeInTheDocument();
  });

  it("shows one column of lands when no mulligan is free", async () => {
    const { user } = await open(DECK);
    await user.selectOptions(await keepRule(), "Bracket 3: Clash");
    await user.selectOptions(
      screen.getByRole("combobox", { name: "Players" }),
      "Two"
    );
    expect(rowsOf("Lands a hand of seven is kept with").slice(0, 2)).toEqual([
      "Cheap ramp in handFirst seven",
      "None3 or 4",
    ]);
  });

  it("offers neither choice in a format that has one answer to both, and says why", async () => {
    await open(aDeck({ ...DECK, format: "modern" }));
    expect(
      await screen.findByText(/The keep rules by bracket cover Commander only/)
    ).toBeVisible();
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
  });

  it("goes back to the format's own table and rule when the format changes", async () => {
    const { user, rerender } = await open(DECK);
    await user.selectOptions(await keepRule(), "Bracket 3: Clash");
    rerender(<OpeningSimulationSlot deck={{ ...DECK, format: "modern" }} />);
    expect(screen.getByText(/kept with 2 to 5 lands/)).toBeVisible();
    expect(
      screen.getByText(/^Each mulligan draws seven new cards/)
    ).toBeVisible();
  });
});

describe("what the simulation says about itself", () => {
  it("lists its rules before any run", async () => {
    await open(DECK);
    const title = await screen.findByRole("heading", {
      level: 4,
      name: "What the simulation assumes",
    });
    const list = within(title.parentElement ?? document.body);
    expect(list.getByText(/kept with 2 to 5 lands/)).toHaveTextContent(
      "not advice"
    );
    expect(list.getByText(/The first mulligan is free/)).toBeVisible();
    expect(list.getByText(/36 of the 99 cards/)).toBeVisible();
    expect(list.getByText(/There is no opponent/)).toBeVisible();
  });

  it("says that a duel has no free mulligan", async () => {
    await open(aDeck({ format: "modern", cards: [FORESTS, ELVES] }));
    expect(
      await screen.findByText(/^Each mulligan draws seven new cards/)
    ).toBeVisible();
    expect(screen.queryByText(/mulligan is free/)).not.toBeInTheDocument();
  });

  it("explains a land count that differs from Draw Odds, and only then", async () => {
    const smashing = addedRow(SHATTERSKULL_SMASHING, { category: "removal" });
    const { rerender } = await open(DECK);
    expect(await screen.findByText(/without a mulligan/)).toBeVisible();
    expect(screen.queryByText(/Draw Odds counts/)).not.toBeInTheDocument();
    rerender(
      <OpeningSimulationSlot deck={withCards(FORESTS, ELVES, smashing)} />
    );
    expect(screen.getByText(/Draw Odds counts 36 lands/)).toHaveTextContent(
      "Here, 37 cards count as lands"
    );
    expect(
      screen.getByText(/Spells that can be played as lands/)
    ).toHaveTextContent(SHATTERSKULL_SMASHING.name);
  });

  it("compares itself with the Mana base check in Commander only, the one format it covers", async () => {
    const { rerender } = await open(DECK);
    const comparison = /The Mana base check asks for enough sources/;
    expect(await screen.findByText(comparison)).toBeVisible();
    rerender(<OpeningSimulationSlot deck={{ ...DECK, format: "modern" }} />);
    expect(screen.queryByText(comparison)).not.toBeInTheDocument();
  });

  it.each([
    {
      cards: [],
      says: "Add cards to the main deck to simulate opening hands.",
    },
    { cards: [ELVES], says: "No card of the main deck counts as a land." },
    {
      cards: [{ ...FORESTS, quantity: 5 }],
      says: "The simulation needs at least 12 cards in the main deck.",
    },
  ])(
    "says what is missing instead of figures: $says",
    async ({ cards, says }) => {
      await open(withCards(...cards));
      expect(await screen.findByText(says)).toBeVisible();
      expect(
        screen.queryByRole("button", { name: "Run the simulation" })
      ).not.toBeInTheDocument();
    }
  );

  it("says so when no card asks for a colour", async () => {
    const { user } = await open(
      withCards(FORESTS, { ...ELVES, manaCost: "{2}" })
    );
    await runWith(user, "42");
    expect(
      screen.getByText("No card of this deck asks for colored mana.")
    ).toBeVisible();
  });

  it("speaks French on a French page", async () => {
    const { user } = await open(DECK, "fr");
    await user.click(
      await screen.findByRole("button", { name: "Lancer la simulation" })
    );
    expect(
      await screen.findByRole("table", { name: "Mains gardées" })
    ).toBeVisible();
    expect(
      screen.getByRole("heading", { name: "Ce que la simulation suppose" })
    ).toBeVisible();
  });
});
