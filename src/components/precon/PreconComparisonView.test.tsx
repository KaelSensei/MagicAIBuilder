/**
 * I-106 slice 2: one line's decks side by side, signed out. The table and the
 * phone's cards both stand in the page and CSS shows one of them, so most
 * checks read the table and one compares the two.
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { BracketFloorRow } from "@/lib/deck/bracket-assessment";
import {
  comparePrecons,
  type PreconSignals,
} from "@/lib/deck/precon-comparison";
import type { PreconVersion } from "@/lib/precon/catalogue";
import type { LineComparison } from "@/lib/precon/line-comparison";
import {
  hydrateWithIntl,
  renderToStringWithIntl,
} from "@/test/hydrate-with-intl";
import { renderWithIntl } from "@/test/render-with-intl";
import { PreconComparisonView } from "./PreconComparisonView";

const GAME_CHANGER: BracketFloorRow = {
  status: "checked",
  rule: "gameChangers",
  count: 1,
  certainty: "exact",
  cards: ["Rhystic Study"],
  floor: 3,
  ruleRef: "2026-12-14#gameChangers",
};
const NO_DENIAL: BracketFloorRow = {
  status: "checked",
  rule: "massLandDenial",
  count: 0,
  certainty: "estimated",
  cards: [],
  floor: 1,
  ruleRef: "2026-12-14#massLandDenial",
};
const COMBOS_UNREAD: BracketFloorRow = {
  status: "notChecked",
  rule: "twoCardCombos",
  reason: "comboDataUnavailable",
  ruleRef: "2026-12-14#twoCardCombos",
};

const READ: PreconSignals = {
  listVersion: 1,
  colourIdentity: { value: ["W", "U"], asOf: "2026-12-24" },
  bracketFloors: {
    floor: 3,
    rows: [GAME_CHANGER, NO_DENIAL, COMBOS_UNREAD],
    asOf: "2026-12-24",
  },
};
const COLOURLESS: PreconSignals = {
  listVersion: 1,
  colourIdentity: { value: [], asOf: "2026-12-24" },
  bracketFloors: { floor: 1, rows: [NO_DENIAL], asOf: "2026-12-24" },
};
const FAILED: PreconSignals = {
  listVersion: 1,
  colourIdentity: "unavailable",
  bracketFloors: "unavailable",
};

const NOT_READ_YET: PreconSignals = { listVersion: 1 };

function precon(id: string, name: string): PreconVersion {
  return {
    id,
    version: 1,
    setCode: "c16",
    name,
    commanderOracleId: "commander",
    setName: "Commander set",
    commanders: [{ name: "Its commander", colorIdentity: [] }],
    releaseDate: "2016-11-11",
    sourceUrl: "https://mtgjson.com/sets/c16/",
    sourceReadAt: "2026-11-20",
    cards: [
      { scryfallId: "commander", quantity: 1, zone: "commander" },
      { scryfallId: "plains", quantity: 99, zone: "main" },
    ],
  };
}

/** A line of one deck per given signals. */
function lineOf(...signals: readonly PreconSignals[]): LineComparison {
  const names = ["Stalwart Unity", "Entropic Uprising", "Breed Lethality"];
  const precons = signals.map((_, index) =>
    precon(`deck-${index + 1}`, names[index])
  );
  const comparison = comparePrecons(
    precons,
    "c16",
    new Map(precons.map(({ id }, index) => [id, signals[index]]))
  );
  if (comparison.kind !== "compared") throw new Error("fixture");
  return {
    comparison,
    setName: "Commander 2016",
    listsReadOn: "2026-11-20",
    faces: Object.fromEntries(
      precons.map(({ id, name }) => [
        id,
        {
          name: `${name}'s commander`,
          imageUri: `https://cards.scryfall.io/grid/front/a/a/${id}.webp`,
        },
      ])
    ),
  };
}

const table = () => screen.getByRole("table");
const rowOf = (name: string | RegExp) =>
  within(table()).getByRole("rowheader", { name }).closest("tr") ?? table();
const cellsOf = (name: string | RegExp) =>
  within(rowOf(name)).getAllByRole("cell");
const rowNames = () =>
  within(table())
    .getAllByRole("rowheader")
    .map((header) => header.textContent);
const columnNames = () =>
  within(table())
    .getAllByRole("columnheader")
    .map((header) => within(header).queryByRole("heading")?.textContent)
    .filter((name) => name !== undefined);

beforeEach(() => localStorage.clear());
afterEach(() => vi.unstubAllGlobals());

describe("PreconComparisonView", () => {
  it("shows one column per deck in catalogue order, under a dated caption", () => {
    renderWithIntl(<PreconComparisonView line={lineOf(READ, COLOURLESS)} />);

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "Commander 2016: the decks side by side",
      })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("table", {
        name: "2 decks of Commander 2016. Lists read on November 20, 2026.",
      })
    ).toBeInTheDocument();
    expect(columnNames()).toEqual(["Stalwart Unity", "Entropic Uprising"]);
  });

  it("gives each value its label, its date and its source in plain words", () => {
    renderWithIntl(<PreconComparisonView line={lineOf(READ, COLOURLESS)} />);

    const [coloured, colourless] = cellsOf("Color identity");
    expect(coloured).toHaveTextContent("White, Blue");
    expect(coloured).toHaveTextContent(
      "Exact · December 24, 2026 · sealed list"
    );
    expect(colourless).toHaveTextContent("Colorless");
    expect(cellsOf("Cards in the box's list")[0]).toHaveTextContent(
      "100 cardsExact · November 20, 2026 · sealed list"
    );
  });

  it("shows the bracket floor with the card that sets it, and never a blanket bracket", () => {
    renderWithIntl(<PreconComparisonView line={lineOf(READ, COLOURLESS)} />);

    const [tripped, clear] = cellsOf("Bracket floor");
    expect(tripped).toHaveTextContent("At least Bracket 3");
    expect(tripped).toHaveTextContent("Game Changers: 1");
    expect(tripped).toHaveTextContent("Rhystic Study");
    expect(tripped).not.toHaveTextContent("Mass land denial");
    expect(tripped).toHaveTextContent(
      "Computed · December 24, 2026 · bracket check"
    );
    expect(clear).toHaveTextContent("At least Bracket 1");
    expect(clear).toHaveTextContent("No restricted card or combo found.");
  });

  it("says the combos were not checked rather than that there are none", () => {
    const unchecked: PreconSignals = {
      ...READ,
      bracketFloors: {
        floor: 1,
        rows: [NO_DENIAL, COMBOS_UNREAD],
        asOf: "2026-12-24",
      },
    };
    renderWithIntl(<PreconComparisonView line={lineOf(unchecked, READ)} />);

    const [cell] = cellsOf("Bracket floor");
    expect(cell).toHaveTextContent(/two-card combos/i);
    expect(cell).not.toHaveTextContent("No restricted card or combo found.");
  });

  it("leaves out a row no deck has a value for, and says it is coming", () => {
    renderWithIntl(<PreconComparisonView line={lineOf(READ, COLOURLESS)} />);

    const rows = ["Color identity", "Cards in the box's list", "Bracket floor"];
    expect(rowNames()).toEqual(rows);
    expect(
      screen
        .getAllByRole("checkbox")
        .map((box) => box.closest("label")?.textContent)
    ).toEqual(rows);
    expect(
      screen.getByText(
        "Not computed yet for any deck: Play styles, How it wins, How heavy it is to pilot, Singles value and sealed price, and Cost of a first upgrade."
      )
    ).toBeInTheDocument();
  });

  it("keeps a row one deck has a value for, and says which deck has none yet", () => {
    renderWithIntl(<PreconComparisonView line={lineOf(READ, NOT_READ_YET)} />);

    const [read, missing] = cellsOf("Bracket floor");
    expect(read).toHaveTextContent("At least Bracket 3");
    expect(missing).toHaveTextContent(/^Not computed yet$/);
  });

  it("keeps a row that failed for every deck, with its retry", () => {
    renderWithIntl(<PreconComparisonView line={lineOf(FAILED, FAILED)} />);

    expect(cellsOf(/^Bracket floor/)[0]).toHaveTextContent(
      "Not available right now"
    );
    expect(
      within(table()).getByRole("button", { name: "Try again: Bracket floor" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("checkbox", { name: "Bracket floor" })
    ).toBeInTheDocument();
  });

  // Text, accessible names and attributes alike: a player cannot read "I-54".
  it.each(["en", "fr"] as const)(
    "shows and announces no roadmap code (%s)",
    (locale) => {
      const { container } = renderWithIntl(
        <PreconComparisonView line={lineOf(READ, NOT_READ_YET, FAILED)} />,
        { locale }
      );

      expect(container.innerHTML).not.toMatch(/\bI-\d+/);
    }
  );

  it("gives a phone the same rows in the same order, one card per deck", () => {
    renderWithIntl(<PreconComparisonView line={lineOf(READ, COLOURLESS)} />);

    const rows = rowNames();
    const cards = screen.getAllByRole("article");
    expect(cards).toHaveLength(2);
    for (const card of cards)
      expect(
        within(card)
          .getAllByRole("term")
          .map((term) => term.textContent)
      ).toEqual(rows);
  });

  it("says a line of one deck has nothing to compare", () => {
    renderWithIntl(<PreconComparisonView line={lineOf(READ)} />);

    expect(
      screen.getByText(
        "This line has one deck, so there is nothing to compare it with."
      )
    ).toBeInTheDocument();
    expect(columnNames()).toEqual(["Stalwart Unity"]);
    expect(
      screen.queryByRole("button", { name: /Focus this deck/ })
    ).not.toBeInTheDocument();
  });

  it("keeps a hidden row hidden at the next visit on this device", async () => {
    const user = userEvent.setup();
    const line = lineOf(READ, COLOURLESS);
    const { unmount } = renderWithIntl(<PreconComparisonView line={line} />);

    await user.click(screen.getByRole("checkbox", { name: "Bracket floor" }));
    expect(
      within(table()).queryByRole("rowheader", { name: "Bracket floor" })
    ).not.toBeInTheDocument();
    unmount();
    renderWithIntl(<PreconComparisonView line={line} />);

    expect(
      within(table()).queryByRole("rowheader", { name: "Bracket floor" })
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("checkbox", { name: "Bracket floor" })
    ).not.toBeChecked();
  });

  it("says so when every row is hidden", async () => {
    const user = userEvent.setup();
    renderWithIntl(<PreconComparisonView line={lineOf(READ, COLOURLESS)} />);

    for (const box of screen.getAllByRole("checkbox")) await user.click(box);

    expect(screen.getByText(/Every row is hidden/)).toBeInTheDocument();
  });

  it("folds the other decks when one is focused, and brings them back", async () => {
    const user = userEvent.setup();
    renderWithIntl(<PreconComparisonView line={lineOf(READ, COLOURLESS)} />);

    await user.click(
      within(table()).getByRole("button", {
        name: "Focus this deck: Entropic Uprising",
      })
    );
    expect(columnNames()).toEqual(["Entropic Uprising"]);
    expect(screen.getAllByRole("article")).toHaveLength(1);
    const back = within(table()).getByRole("button", {
      name: "Show every deck",
    });
    expect(back).toHaveFocus();

    await user.click(back);
    expect(columnNames()).toEqual(["Stalwart Unity", "Entropic Uprising"]);
  });

  it("tries a failed row again and keeps the other rows meanwhile", async () => {
    const user = userEvent.setup();
    const fetchLine = vi.fn(async (_url: string) =>
      Response.json(lineOf(READ, COLOURLESS))
    );
    vi.stubGlobal("fetch", fetchLine);
    renderWithIntl(<PreconComparisonView line={lineOf(FAILED, COLOURLESS)} />);
    expect(cellsOf(/^Bracket floor/)[0]).toHaveTextContent(
      "Not available right now · bracket check"
    );
    expect(cellsOf("Cards in the box's list")[0]).toHaveTextContent(
      "100 cards"
    );

    await user.click(
      within(table()).getByRole("button", { name: "Try again: Bracket floor" })
    );

    await waitFor(() =>
      expect(cellsOf("Bracket floor")[0]).toHaveTextContent(
        "At least Bracket 3"
      )
    );
    expect(fetchLine).toHaveBeenCalledWith("/api/precons/lines/c16/comparison");
    expect(screen.getByRole("status")).toHaveTextContent(
      "The comparison is up to date."
    );
    expect(screen.getByRole("heading", { level: 1 })).toHaveFocus();
  });

  it.each([
    ["the server refuses", async () => new Response(null, { status: 429 })],
    ["the answer is not a comparison", async () => Response.json({})],
    [
      "the network fails",
      async () => {
        throw new TypeError("offline");
      },
    ],
  ])("says the row is still not available when %s", async (_case, answer) => {
    const user = userEvent.setup();
    vi.stubGlobal("fetch", vi.fn(answer));
    renderWithIntl(<PreconComparisonView line={lineOf(FAILED, COLOURLESS)} />);

    await user.click(
      within(table()).getByRole("button", {
        name: "Try again: Color identity",
      })
    );

    expect(
      await screen.findByText("Still not available. Try again in a minute.")
    ).toBeInTheDocument();
    expect(cellsOf(/^Color identity/)[1]).toHaveTextContent("Colorless");
  });

  it("arrives whole in the server's HTML, and the browser agrees with it", async () => {
    localStorage.setItem("mab-precon-hidden-rows", "bracketFloors");
    const view = <PreconComparisonView line={lineOf(READ, COLOURLESS)} />;

    const html = renderToStringWithIntl(view);
    expect(html).toContain("Entropic Uprising");
    expect(html).toContain("Rhystic Study");
    expect(html).toContain(
      'src="https://cards.scryfall.io/grid/front/a/a/deck-1.webp"'
    );
    const { mismatches, unmount } = await hydrateWithIntl(html, view);

    expect(mismatches).toEqual([]);
    unmount();
  });

  it("speaks French, dates included", () => {
    renderWithIntl(<PreconComparisonView line={lineOf(READ, COLOURLESS)} />, {
      locale: "fr",
    });

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "Commander 2016 : les decks côte à côte",
      })
    ).toBeInTheDocument();
    expect(cellsOf("Identité de couleur")[0]).toHaveTextContent(
      "Exact · 24 décembre 2026 · liste scellée"
    );
  });
});
