/**
 * The list of a deck someone else reads: its cards by category as text or as
 * whole cards, and the filter that keeps one category.
 *
 * Sociable: the real catalogs, categories, mana symbols and view switch.
 */
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { TOUCH_MIN_HEIGHT, TOUCH_MIN_WIDTH } from "@/components/ui/target-size";
import { renderWithIntl, type TestLocale } from "@/test/render-with-intl";
import type { ReadOnlyCard } from "./ReadOnlyCardGroups";
import { ReadOnlyDeckList } from "./ReadOnlyDeckList";

/** One row of the list, an artifact with one copy and no image unless told otherwise. */
function aRow(
  name: string,
  overrides: Partial<ReadOnlyCard> = {}
): ReadOnlyCard {
  return {
    id: `row-${name}`,
    name,
    category: "artifact",
    quantity: 1,
    zone: "main",
    manaCost: "",
    imageUri: "",
    isGameChanger: false,
    isCommander: false,
    isPartner: false,
    ...overrides,
  };
}

const SOL_RING = aRow("Sol Ring", {
  manaCost: "{1}",
  imageUri: "https://cards.scryfall.io/grid/front/f/c/sol-ring.webp",
});
const MANA_VAULT = aRow("Mana Vault", { manaCost: "{1}", isGameChanger: true });
const COUNTERSPELL = aRow("Counterspell", {
  category: "instant",
  manaCost: "{U}{U}",
});
const ISLAND = aRow("Island", { category: "land", quantity: 9 });

const CARDS = [ISLAND, SOL_RING, COUNTERSPELL, MANA_VAULT];

// The page remembers its reader's view in the browser, which every test here shares.
beforeEach(() => {
  localStorage.clear();
});

/** Renders the list, and records the card it asks the page to show beside it. */
function renderList(
  cards: readonly ReadOnlyCard[] = CARDS,
  locale: TestLocale = "en"
) {
  const previews: (string | null)[] = [];
  const { container } = renderWithIntl(
    <ReadOnlyDeckList
      deck={{ name: "Thrasios Tymna", format: "commander" }}
      commandZone={[]}
      cards={cards}
      onPreview={(card) => previews.push(card?.name ?? null)}
    />,
    { locale }
  );
  return { container, previews, user: userEvent.setup() };
}

/** The headings of the categories on screen, each with its number of cards. */
function headings(): readonly (string | null)[] {
  return screen
    .queryAllByRole("heading", { level: 2 })
    .map((heading) => heading.textContent);
}

/** The row of a card in the text view. */
function rowOf(name: string): HTMLElement {
  const row = screen.getByText(name).closest("li");
  if (!row) throw new Error(`${name} is not on a row`);
  return row;
}

describe("ReadOnlyDeckList, the text view", () => {
  it("groups the cards by category in the app's order, with the copies of each counted", () => {
    renderList();

    expect(headings()).toEqual(["Instants1", "Artifacts2", "Lands9"]);
  });

  it("names the categories in the reader's language", () => {
    renderList(CARDS, "fr");

    expect(headings()).toEqual(["Éphémères1", "Artefacts2", "Terrains9"]);
  });

  it("heads the mana accelerators in French with the word the statistics use", () => {
    renderList([aRow("Cultivate", { category: "ramp" })], "fr");

    expect(headings()).toEqual(["Accélération de mana1"]);
  });

  it("lists a category the app does not know last, under the name it was typed with", () => {
    const typed = aRow("Krenko, Mob Boss", { category: "Goblins & amis" });

    renderList([typed, ...CARDS], "fr");

    expect(headings()).toEqual([
      "Éphémères1",
      "Artefacts2",
      "Terrains9",
      "Goblins & amis1",
    ]);
    expect(rowOf("Krenko, Mob Boss")).toBeInTheDocument();
  });

  it("lists no companion, which the share page shows beside the list", () => {
    renderList([
      aRow("Lurrus of the Dream-Den", { category: "companion" }),
      ISLAND,
    ]);

    expect(headings()).toEqual(["Lands9"]);
  });

  it("writes the copies of a card it holds more than once, and no number for a single card", () => {
    renderList();

    expect(rowOf("Island")).toHaveTextContent("9Island");
    expect(rowOf("Counterspell").textContent).toBe("Counterspell");
  });

  it("marks a Game Changer, its name in full for a screen reader, and no other card", () => {
    renderList();

    const mark = screen.getByText("Game Changer");

    expect(rowOf("Mana Vault")).toContainElement(mark);
    expect(rowOf("Mana Vault")).toHaveTextContent("GC");
  });

  // I-64 requirement 4.5: a finger and a keyboard never see a hover title.
  it("says under the list what GC means, once", () => {
    renderList();

    expect(
      screen.getByText(
        "GC: Game Changer, a card of the official list that counts toward the deck’s bracket."
      )
    ).toBeVisible();
  });

  it("draws a card's cost as mana symbols, and nothing for a land", () => {
    renderList();

    expect(within(rowOf("Counterspell")).getAllByAltText("{U}")).toHaveLength(
      2
    );
    expect(within(rowOf("Island")).queryByRole("img")).toBeNull();
  });

  it("reports the card under the pointer, then none once it leaves the list", async () => {
    const { previews, user } = renderList();

    await user.hover(screen.getByText("Sol Ring"));
    expect(previews.at(-1)).toBe("Sol Ring");

    await user.hover(screen.getByText("Mana Vault"));
    expect(previews.at(-1)).toBe("Mana Vault");

    await user.unhover(screen.getByText("Mana Vault"));
    expect(previews.at(-1)).toBeNull();
  });
});

describe("ReadOnlyDeckList, the category filter", () => {
  it("opens on every category, and offers one choice per category the deck has", () => {
    renderList();

    const filter = screen.getByRole("toolbar", { name: "Category" });

    expect(
      within(filter)
        .getAllByRole("button")
        .map((choice) => [
          choice.textContent,
          choice.getAttribute("aria-pressed"),
        ])
    ).toEqual([
      ["All", "true"],
      ["Instants1", "false"],
      ["Artifacts2", "false"],
      ["Lands9", "false"],
    ]);
  });

  it("keeps only the chosen category, then every one again", async () => {
    const { user } = renderList();

    await user.click(screen.getByRole("button", { name: /^Instants/ }));
    expect(headings()).toEqual(["Instants1"]);
    expect(screen.queryByText("Sol Ring")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "All" }));
    expect(headings()).toEqual(["Instants1", "Artifacts2", "Lands9"]);
  });

  it("keeps the chosen category when the player changes the view", async () => {
    const { user } = renderList();

    await user.click(screen.getByRole("button", { name: /^Artifacts/ }));
    await user.click(screen.getByRole("button", { name: "Card view" }));

    expect(headings()).toEqual(["Artifacts2"]);
  });

  it("is named in French, and so are its choices", () => {
    renderList(CARDS, "fr");

    const filter = screen.getByRole("toolbar", { name: "Catégorie" });

    expect(
      within(filter)
        .getAllByRole("button")
        .map((choice) => choice.textContent)
    ).toEqual(["Tout", "Éphémères1", "Artefacts2", "Terrains9"]);
  });
});

describe("ReadOnlyDeckList, the card view", () => {
  it("draws each card whole, and names a card saved without an image", async () => {
    const { user } = renderList();

    await user.click(screen.getByRole("button", { name: "Card view" }));

    expect(screen.getByRole("img", { name: "Sol Ring" })).toHaveAttribute(
      "src",
      SOL_RING.imageUri
    );
    expect(screen.queryByRole("img", { name: "Mana Vault" })).toBeNull();
    expect(screen.getByText("Mana Vault")).toBeInTheDocument();
  });

  it("writes the copies under a card it holds more than once", async () => {
    const { user } = renderList();

    await user.click(screen.getByRole("button", { name: "Card view" }));

    expect(screen.getByText("9×")).toBeInTheDocument();
    expect(screen.queryByText("1×")).not.toBeInTheDocument();
  });
});

describe("ReadOnlyDeckList, an empty deck", () => {
  it("draws nothing, so no filter stands over no card", () => {
    const { container } = renderList([]);

    expect(container).toBeEmptyDOMElement();
  });
});

// I-117 requirement 6.1: "All" was 15 px wide.
describe("ReadOnlyDeckList, under a thumb", () => {
  it("gives each category a thumb's size on a touch screen", () => {
    renderList();

    const toolbar = screen.getByRole("toolbar");
    for (const category of within(toolbar).getAllByRole("button")) {
      expect(category).toHaveClass(TOUCH_MIN_HEIGHT, TOUCH_MIN_WIDTH);
    }
  });

  // The strip that scrolls on a phone cuts what leaves it, so a line pulled one
  // pixel below it could not be seen: only the text's colour told the choice.
  it("keeps the chosen category's line inside the strip that scrolls", () => {
    renderList();

    const all = within(screen.getByRole("toolbar")).getByRole("button", {
      pressed: true,
    });
    expect(all).toHaveClass("border-b", "lg:-mb-px");
    expect(all).not.toHaveClass("-mb-px");
  });
});
