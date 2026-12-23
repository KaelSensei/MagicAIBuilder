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

/** The stacked bar's segments, found by the colour and count in their title. */
function segment(container: HTMLElement, title: string): HTMLElement {
  const found = container.querySelector<HTMLElement>(`[title="${title}"]`);
  if (found === null) throw new Error(`No segment titled ${title}`);
  return found;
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

    expect(segment(container, "White: 9").style.boxShadow).toBe(
      "inset 0 0 0 1px var(--chart-outline)"
    );
    expect(segment(container, "Black: 15").style.boxShadow).toBe(
      "inset 0 0 0 1px var(--chart-outline)"
    );
    expect(segment(container, "Blue: 12").style.boxShadow).toBe("");
  });

  it("marks each segment with its colour's official symbol, and names it in the reader's language", () => {
    const { container } = renderWithIntl(
      <ColorDistribution distribution={{ G: 31, U: 24, C: 0 }} />,
      { locale: "fr" }
    );

    expect(symbolsOf(segment(container, "Bleu : 24"))).toEqual(["{U}"]);
    expect(symbolsOf(segment(container, "Vert : 31"))).toEqual(["{G}"]);
  });

  it("paints each segment with the chart token of its own colour", () => {
    const { container } = renderWithIntl(
      <ColorDistribution distribution={{ U: 24, G: 31 }} />,
      { locale: "en" }
    );

    expect(segment(container, "Blue: 24").style.backgroundColor).toBe(
      "var(--chart-mana-u)"
    );
    expect(segment(container, "Green: 31").style.backgroundColor).toBe(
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
    expect(segment(container, "Green: 31")).toBeInTheDocument();
  });

  it("writes the half symbols of a hybrid cost as the reader does", async () => {
    const { container } = renderWithIntl(
      <ColorDistribution distribution={{ W: 1.5, U: 2 }} />,
      { locale: "fr" }
    );

    expect(segment(container, "Blanc : 1,5")).toBeInTheDocument();
    expect(screen.getByText("1,5")).toBeInTheDocument();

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
