/**
 * Sociable tests of the colour chart: what tells its colours apart without
 * their hue, and its table (I-49 requirements 2.2, 2.3 and 3.3). They render
 * the real chart with the real catalogs and the real mana symbols.
 */
import { describe, expect, it } from "vitest";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithIntl } from "@/test/render-with-intl";
import { ColorDistribution } from "./ColorDistribution";

/** The stacked bar's segment that holds a colour's symbol, such as "{U}". */
function segment(container: HTMLElement, symbol: string): HTMLElement {
  const found = container
    .querySelector(`.chart-mark img[alt="${symbol}"]`)
    ?.closest<HTMLElement>(".chart-mark");
  if (!found) throw new Error(`No segment with ${symbol}`);
  return found;
}

/** A colour's row under the bar: its name, then its count. */
function rowText(name: string): readonly (string | null)[] {
  const row = screen.getByText(name).parentElement;
  return [...(row?.children ?? [])]
    .map((cell) => cell.textContent)
    .filter((text) => text !== "");
}

/** The mana symbols an element shows, in reading order. */
function symbolsOf(element: HTMLElement): readonly (string | null)[] {
  return [...element.querySelectorAll("img")].map((image) =>
    image.getAttribute("alt")
  );
}

/** A table's rows as the text of their cells, the header row first. */
function rowsOf(table: HTMLElement): readonly (readonly (string | null)[])[] {
  return within(table)
    .getAllByRole("row")
    .map((row) => [...row.children].map((cell) => cell.textContent));
}

describe("ColorDistribution", () => {
  it("edges white and black with the chart outline, which melt into one theme each", () => {
    const { container } = renderWithIntl(
      <ColorDistribution distribution={{ W: 9, U: 12, B: 15 }} />,
      { locale: "en" }
    );

    expect(segment(container, "{W}").style.boxShadow).toBe(
      "inset 0 0 0 1px var(--chart-outline)"
    );
    expect(segment(container, "{B}").style.boxShadow).toBe(
      "inset 0 0 0 1px var(--chart-outline)"
    );
    expect(segment(container, "{U}").style.boxShadow).toBe("");
  });

  it("marks each segment with its colour's official symbol, and names and counts it in its row, in the reader's language", () => {
    const { container } = renderWithIntl(
      <ColorDistribution distribution={{ G: 31, U: 24, C: 0 }} />,
      { locale: "fr" }
    );

    expect(symbolsOf(segment(container, "{U}"))).toEqual(["{U}"]);
    expect(symbolsOf(segment(container, "{G}"))).toEqual(["{G}"]);
    expect(rowText("Bleu")).toEqual(["Bleu", "24"]);
    expect(rowText("Vert")).toEqual(["Vert", "31"]);
  });

  it("paints each segment with the chart token of its own colour", () => {
    const { container } = renderWithIntl(
      <ColorDistribution distribution={{ U: 24, G: 31 }} />,
      { locale: "en" }
    );

    expect(segment(container, "{U}").style.backgroundColor).toBe(
      "var(--chart-mana-u)"
    );
    expect(segment(container, "{G}").style.backgroundColor).toBe(
      "var(--chart-mana-g)"
    );
  });

  it("shows the same colours and counts as a table, and the bars again", async () => {
    const user = userEvent.setup();
    const { container } = renderWithIntl(
      <ColorDistribution distribution={{ G: 31, U: 24 }} />,
      { locale: "en" }
    );
    expect(screen.queryByRole("table")).not.toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: "Show as table Color Distribution" })
    );

    expect(
      rowsOf(screen.getByRole("table", { name: "Color Distribution" }))
    ).toEqual([
      ["Color", "Count"],
      ["Blue", "24"],
      ["Green", "31"],
    ]);
    expect(symbolsOf(container)).toEqual([]);

    // The same button turns back, so a keyboard user keeps their place.
    const back = screen.getByRole("button", {
      name: "Show as chart Color Distribution",
    });
    expect(back).toHaveFocus();
    await user.keyboard("{Enter}");

    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(segment(container, "{G}")).toBeInTheDocument();
  });

  it("writes the half symbols of a hybrid cost as the reader does", async () => {
    renderWithIntl(<ColorDistribution distribution={{ W: 1.5, U: 2 }} />, {
      locale: "fr",
    });

    expect(rowText("Blanc")).toEqual(["Blanc", "1,5"]);

    await userEvent.click(
      screen.getByRole("button", { name: /^Afficher en tableau/ })
    );
    expect(rowsOf(screen.getByRole("table"))).toContainEqual(["Blanc", "1,5"]);
  });

  it("draws nothing for a deck without colour", () => {
    const { container } = renderWithIntl(
      <ColorDistribution distribution={{}} />,
      { locale: "en" }
    );

    expect(container).toBeEmptyDOMElement();
  });
});
