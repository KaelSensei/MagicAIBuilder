/**
 * The Stacks and Text views of a deck someone else built, on its public page and
 * behind its share link (I-37 requirements 2.7 and 2.8): the page's own cards,
 * read and copied but never changed, in the view this browser remembers.
 *
 * Sociable: the real views, catalogs, categories, symbols and preferences. The
 * clipboard, the print dialog and the width of the screen are the browser's, and
 * are replaced.
 */
import { cleanup, screen, within } from "@testing-library/react";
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
import {
  READER_VIEW_PREFERENCES_STORAGE_KEY,
  useReaderViewPreferencesStore,
} from "@/lib/ui/reader-view-preferences";
import { useDeckTextPreferencesStore } from "@/lib/ui/deck-text-preferences";
import { renderWithIntl, type TestLocale } from "@/test/render-with-intl";
import type { ReadOnlyCard } from "./ReadOnlyCardGroups";
import { ReadOnlyDeckList } from "./ReadOnlyDeckList";
import { readerStacksCode, readerTextCode } from "./reader-views";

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
    imageUri: `https://cards.scryfall.io/grid/front/${encodeURIComponent(name)}.webp`,
    isGameChanger: false,
    isCommander: false,
    isPartner: false,
    ...overrides,
  };
}

const THRASIOS = aRow("Thrasios", {
  category: "commander",
  isCommander: true,
  manaCost: "{G}{U}",
});
const SOL_RING = aRow("Sol Ring", { manaCost: "{1}" });
const MANA_VAULT = aRow("Mana Vault", { imageUri: "" });
const ISLAND = aRow("Island", { category: "land", quantity: 9 });
const OPT = aRow("Opt", { category: "land", zone: "maybeboard" });
const CARDS = [ISLAND, OPT, SOL_RING, MANA_VAULT];

function openPage(locale: TestLocale = "en") {
  return renderWithIntl(
    <ReadOnlyDeckList
      deck={{ name: "Thrasios Value", format: "commander" }}
      commandZone={[THRASIOS]}
      cards={CARDS}
      onPreview={() => undefined}
    />,
    { locale }
  );
}

const button = (name: string | RegExp) => screen.getByRole("button", { name });
const press = (name: string | RegExp) => userEvent.click(button(name));
const stacks = () => screen.getByRole("region", { name: "Stacks view" });
const text = () => screen.getByRole("region", { name: "Text view" });

/** Makes the screen narrower than 768 px, or wide again. */
function setNarrow(matches: boolean): void {
  vi.stubGlobal("matchMedia", () => ({
    matches,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
}

/** Loads the page again: memory is lost, what the browser stored is read back. */
async function reload(): Promise<void> {
  cleanup();
  const stored = localStorage.getItem(READER_VIEW_PREFERENCES_STORAGE_KEY);
  useReaderViewPreferencesStore.setState(
    useReaderViewPreferencesStore.getInitialState(),
    true
  );
  localStorage.setItem(READER_VIEW_PREFERENCES_STORAGE_KEY, stored ?? "null");
  await useReaderViewPreferencesStore.persist.rehydrate();
  openPage();
}

/** The names of the images on the page, without their path. */
function images(): readonly string[] {
  return [...document.querySelectorAll("li img")].map((image) =>
    decodeURIComponent(image.getAttribute("src") ?? "").replace(
      /^.*\/|\.webp$/g,
      ""
    )
  );
}

const writeText = vi.fn(async (_text: string) => undefined);

beforeAll(async () => {
  await readerStacksCode.load();
  await readerTextCode.load();
});

beforeEach(() => {
  writeText.mockClear();
  vi.stubGlobal("navigator", { ...navigator, clipboard: { writeText } });
  useReaderViewPreferencesStore.setState(
    useReaderViewPreferencesStore.getInitialState(),
    true
  );
  useDeckTextPreferencesStore.setState(
    useDeckTextPreferencesStore.getInitialState(),
    true
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});

describe("the way to a view", () => {
  it("offers the four views, and opens on the list", () => {
    openPage();

    const layout = screen.getByRole("group", { name: "Layout" });
    expect(
      within(layout)
        .getAllByRole("button")
        .map((view) => [view.textContent, view.getAttribute("aria-pressed")])
    ).toEqual([
      ["List view", "true"],
      ["Card view", "false"],
      ["Stacks view", "false"],
      ["Text view", "false"],
    ]);
  });

  it.each(["Card view", "Stacks view", "Text view"])(
    "finds the %s again after a reload",
    async (view) => {
      openPage();
      await press(view);

      await reload();

      expect(button(view)).toHaveAttribute("aria-pressed", "true");
      expect(button("List view")).toHaveAttribute("aria-pressed", "false");
    }
  );

  it("shows the list on a narrow screen until the stacks are chosen there", async () => {
    openPage();
    await press("Stacks view");
    setNarrow(true);
    await reload();
    expect(button("List view")).toHaveAttribute("aria-pressed", "true");
    expect(screen.queryByRole("region", { name: "Stacks view" })).toBeNull();

    await press("Stacks view");

    expect(stacks()).toBeInTheDocument();
  });

  it("speaks French", async () => {
    openPage("fr");

    await press("Vue en piles");
    expect(
      screen.getByRole("region", { name: "Vue en piles" })
    ).toBeInTheDocument();
    await press("Vue texte");
    expect(button("Copier la liste")).toBeInTheDocument();
  });
});

describe("the stacks of a reader", () => {
  beforeEach(async () => {
    openPage();
    await press("Stacks view");
  });

  /** The columns, each as its heading then its cards. */
  const columns = () =>
    within(stacks())
      .getAllByRole("list")
      .map((stack) => [
        stack.parentElement?.querySelector("h2")?.textContent,
        ...within(stack)
          .getAllByRole("button")
          .map((card) => card.textContent),
      ]);

  it("hold the categories of the list, Considering's cards where the list has them", () => {
    expect(columns()).toEqual([
      ["Artifacts2", "1 Sol Ring", "1 Mana Vault"],
      ["Lands10", "9 Island", "1 Opt"],
    ]);
  });

  it("keep the chosen category", async () => {
    await press(/^Lands/);

    expect(columns()).toEqual([["Lands10", "9 Island", "1 Opt"]]);
  });

  it("show the lowest card of each, and the one the pointer or the focus reaches", async () => {
    expect(images()).toEqual(["Opt"]);

    await userEvent.hover(button("9 Island"));
    expect(images()).toEqual(["Island", "Opt"]);

    await userEvent.unhover(button("9 Island"));
    expect(images()).toEqual(["Opt"]);
  });

  it("open a card at a press, and close it at Escape or a press elsewhere", async () => {
    await press("9 Island");
    await userEvent.hover(button("1 Opt"));

    expect(button(/9 Island/)).toHaveAttribute("aria-expanded", "true");
    const face = document.getElementById(
      button(/9 Island/).getAttribute("aria-controls") ?? ""
    );
    expect(face).not.toBeNull();
    expect(
      within(face ?? document.body).getByRole("img", { name: "Island" })
    ).toBeInTheDocument();

    await userEvent.keyboard("{Escape}");
    expect(button("9 Island")).toHaveAttribute("aria-expanded", "false");

    await press("1 Sol Ring");
    await userEvent.click(document.body);
    expect(button("1 Sol Ring")).toHaveAttribute("aria-expanded", "false");
  });

  it("have one control per card, the one that opens it, and nothing that changes the deck", () => {
    expect(
      within(stacks())
        .getAllByRole("button")
        .map((control) => control.textContent)
    ).toEqual(["1 Sol Ring", "1 Mana Vault", "9 Island", "1 Opt"]);
    for (const role of ["combobox", "checkbox", "textbox", "spinbutton"]) {
      expect(within(stacks()).queryByRole(role)).toBeNull();
    }
    expect(stacks().querySelector("[aria-roledescription]")).toBeNull();
  });
});

describe("the text of a reader", () => {
  beforeEach(async () => {
    openPage();
    await press("Text view");
  });

  const headings = () =>
    within(text())
      .getAllByRole("heading")
      .map((heading) => heading.textContent?.trim());

  it("lists the commander, then the categories of the list, with their counts", () => {
    expect(headings()).toEqual(["Commander 1", "Artifacts 2", "Lands 10"]);
    // The commander, the two artifacts and nine Islands: Considering is no part of the deck.
    expect(text()).toHaveTextContent("12 cards");
  });

  it("copies the list with each zone under its name", async () => {
    await press("Copy the list");

    expect(button("Copied")).toBeInTheDocument();
    expect(writeText).toHaveBeenCalledWith(
      [
        "Commander",
        "1 Thrasios",
        "",
        "Deck",
        "1 Sol Ring",
        "1 Mana Vault",
        "9 Island",
        "",
        "Considering",
        "1 Opt",
      ].join("\n")
    );
  });

  it("shows, copies and prints the chosen category alone, and says so", async () => {
    await press(/^Artifacts/);

    expect(headings()).toEqual(["Artifacts 2"]);
    expect(text()).toHaveTextContent(
      "2 of 12 cards · The filter also applies to the copy and the print."
    );
    await press("Copy the list");
    expect(writeText).toHaveBeenCalledWith("Deck\n1 Sol Ring\n1 Mana Vault");
  });

  it("says nothing of a filter while every category shows", () => {
    expect(text()).not.toHaveTextContent("The filter");
  });

  it("shows the mana costs once asked, the commander's too", async () => {
    await press("Show mana costs");

    expect(within(text()).getAllByAltText("{G}")).toHaveLength(1);
    expect(within(text()).getAllByAltText("{1}")).toHaveLength(1);
  });

  it("holds a printed page with the deck's name and the same cards", () => {
    const paper = document.querySelector("body > [data-deck-print]");

    expect(paper?.querySelector("h1")).toHaveTextContent("Thrasios Value");
    expect(paper?.querySelector("p")).toHaveTextContent("Commander · 12 cards");
    expect(
      [...(paper?.querySelectorAll("li") ?? [])].map((line) =>
        line.textContent?.trim()
      )
    ).toEqual([
      "1 Thrasios",
      "1 Sol Ring",
      "1 Mana Vault",
      "9 Island",
      "1 Opt",
    ]);
  });

  it("shows no price, even to a reader whose builder does", () => {
    useDeckTextPreferencesStore.setState({ price: true });
    cleanup();
    openPage();

    expect(screen.queryByRole("button", { name: "Show prices" })).toBeNull();
    expect(text()).not.toHaveTextContent(/price|\$/);
  });

  it("offers the copy, the print and the costs, and nothing that changes the deck", () => {
    expect(
      within(text())
        .getAllByRole("button")
        .map((control) => control.textContent)
    ).toEqual(["Copy the list", "Print", "Show mana costs"]);
    expect(within(text()).queryByRole("combobox")).toBeNull();
  });
});
