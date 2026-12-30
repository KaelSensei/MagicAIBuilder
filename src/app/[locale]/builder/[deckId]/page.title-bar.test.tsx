/**
 * The builder's title bar for keyboard and screen-reader players (design audit S10, I-04): the
 * button that confirms a new deck name, the deck-name button and its pencil, the back link and
 * the "AI" badge.
 *
 * Sociable: the page, the real deck store and the real deck client, answered by the in-memory
 * deck API through `deckApiHandlers`. MSW serves the page's other routes with empty answers, and
 * Next's app-router contexts carry the route params and the router, so the real
 * `@/i18n/navigation` runs. No module is mocked. The deck comes from the in-memory API's own
 * `emptyApiDeck`: the page reads the deck API's shape, which `aDeck` (the store's `Deck`) is not.
 *
 * jsdom loads no stylesheet and computes no layout, so sizes and focus styles are read from the
 * Tailwind classes; `e2e/focus-visible.spec.ts` measures the outline in a browser.
 */
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import type { Session } from "next-auth";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";
import { PathParamsContext } from "next/dist/shared/lib/hooks-client-context.shared-runtime";
import {
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  onTestFinished,
  vi,
} from "vitest";
import { keyboardShortcutsModalCode } from "@/components/layout/KeyboardShortcutsModalSlot";
import { focusRingClassName } from "@/components/ui/focus";
import { useDeckStore } from "@/lib/deck/store";
import { EMPTY_SEARCH_RESPONSE } from "@/lib/scryfall/types";
import { useUIStore } from "@/lib/ui/store";
import { deckApiHandlers } from "@/test/fake-deck-client";
import { HIDES_FOCUS_OUTLINE } from "@/test/focus-outline";
import { createInMemoryDeckApi, emptyApiDeck } from "@/test/in-memory-deck-api";
import { aLegalityVerdict } from "@/test/builders/legality";
import { setupMsw } from "@/test/msw";
import { noSearchHelp } from "@/test/no-search-help";
import { renderWithProviders } from "@/test/render";
import BuilderPage from "./page";

const DECK_ID = "atraxa";
const DECK_NAME = "Atraxa Superfriends";

/**
 * A colour from Tailwind's built-in palette, such as `text-purple-400`: one hue in both themes,
 * which no contrast test checks. Theme tokens (`--accent-text`, …) are held by
 * `src/styles/contrast.test.ts`.
 */
const RAW_PALETTE_HUE = /\b(?:text|bg|border)-[a-z]+-\d{2,3}\b/;

/** A signed-in player who owns the deck under test. */
const PLAYER: Session = {
  user: { id: "player-1", name: "Kael" },
  expires: "2099-01-01T00:00:00.000Z",
};

const api = createInMemoryDeckApi();

setupMsw(
  noSearchHelp,
  ...deckApiHandlers(api),
  http.get("/api/decks/:id/legality", () =>
    HttpResponse.json(aLegalityVerdict())
  ),
  // Game Changers, banlist and the search panel read the shared Scryfall cache; empty lists will do.
  http.get("/api/cache/search", () =>
    HttpResponse.json({ hit: true, data: EMPTY_SEARCH_RESPONSE })
  ),
  http.get("/api/search/translate", () =>
    HttpResponse.json({ available: false })
  ),
  http.get("/api/meta/:slug/history", () =>
    HttpResponse.json({ report: null, snapshotCount: 0, windowDays: 90 })
  )
);

/**
 * Opens Atraxa Superfriends at `/<locale>/builder/atraxa` and waits for its title bar.
 *
 * @param locale - the interface language, English unless a test reads the French labels
 * @returns the button that starts a rename, inside the heading that names the deck
 */
async function openAtraxa(locale: "en" | "fr" = "en"): Promise<HTMLElement> {
  const router = {
    back: vi.fn(),
    forward: vi.fn(),
    refresh: vi.fn(),
    push: vi.fn(),
    replace: vi.fn(),
    prefetch: vi.fn(),
  };
  renderWithProviders(
    <AppRouterContext.Provider value={router}>
      <PathParamsContext.Provider value={{ locale, deckId: DECK_ID }}>
        <BuilderPage />
      </PathParamsContext.Provider>
    </AppRouterContext.Provider>,
    { session: PLAYER, locale }
  );
  const heading = await screen.findByRole("heading", {
    level: 1,
    name: DECK_NAME,
  });
  return within(heading).getByRole("button", { name: DECK_NAME });
}

// As an idle page does: the list then opens at once, not after its loading state.
beforeAll(() => keyboardShortcutsModalCode.load());

beforeEach(() => {
  api.reset();
  api.seedDeck(emptyApiDeck(DECK_ID, DECK_NAME));
  localStorage.clear();
  useDeckStore.setState(useDeckStore.getInitialState(), true);
  useUIStore.setState(useUIStore.getInitialState(), true);
  // jsdom does not implement scrollTo; framer-motion calls it while measuring the panels' entry.
  vi.spyOn(window, "scrollTo").mockImplementation(() => undefined);
  onTestFinished(() => {
    vi.restoreAllMocks();
  });
});

describe("builder page: the title bar for keyboard and screen-reader players", () => {
  describe("renaming the deck", () => {
    it("names the button that confirms the new name", async () => {
      const user = userEvent.setup();
      await user.click(await openAtraxa());

      expect(
        screen.getByRole("button", { name: "Save the name" })
      ).toBeInTheDocument();
    });

    it("names that button in French for a French player", async () => {
      const user = userEvent.setup();
      await user.click(await openAtraxa("fr"));

      expect(
        screen.getByRole("button", { name: "Enregistrer le nom" })
      ).toBeInTheDocument();
    });

    // Pressing the button moves focus off the field first. Focus stays inside the rename row, so
    // that move saves nothing, and the button's own click saves. One save either way.
    it("saves the typed name once when the player presses that button", async () => {
      const user = userEvent.setup();
      await user.click(await openAtraxa());
      await user.clear(
        screen.getByRole("textbox", { name: "Click to rename" })
      );
      await user.paste("Atraxa Tempo");

      await user.click(screen.getByRole("button", { name: "Save the name" }));

      expect(
        await screen.findByRole("heading", { level: 1, name: "Atraxa Tempo" })
      ).toBeInTheDocument();
      await waitFor(() =>
        expect(api.savedDeck(DECK_ID)?.name).toBe("Atraxa Tempo")
      );
      expect(api.updateDeck).toHaveBeenCalledTimes(1);
    });

    // A screen reader can activate the button while focus stays in the field, so no blur saves
    // first: the button's own click must save, once.
    it("saves the typed name once when the button is activated while the field keeps focus", async () => {
      const user = userEvent.setup();
      await user.click(await openAtraxa());
      await user.clear(
        screen.getByRole("textbox", { name: "Click to rename" })
      );
      await user.paste("Atraxa Tempo");

      fireEvent.click(screen.getByRole("button", { name: "Save the name" }));

      expect(
        await screen.findByRole("heading", { level: 1, name: "Atraxa Tempo" })
      ).toBeInTheDocument();
      await waitFor(() =>
        expect(api.savedDeck(DECK_ID)?.name).toBe("Atraxa Tempo")
      );
      expect(api.updateDeck).toHaveBeenCalledTimes(1);
    });

    it("keeps the saved name when the player presses Escape", async () => {
      const user = userEvent.setup();
      await user.click(await openAtraxa());
      await user.clear(
        screen.getByRole("textbox", { name: "Click to rename" })
      );
      await user.paste("Atraxa Tempo");

      await user.keyboard("{Escape}");

      expect(
        await screen.findByRole("heading", { level: 1, name: DECK_NAME })
      ).toBeInTheDocument();
      expect(api.updateDeck).not.toHaveBeenCalled();
    });

    it("saves nothing and keeps the saved name when the new name is only spaces", async () => {
      const user = userEvent.setup();
      await user.click(await openAtraxa());
      await user.clear(
        screen.getByRole("textbox", { name: "Click to rename" })
      );
      await user.paste("   ");

      await user.keyboard("{Enter}");

      expect(
        await screen.findByRole("heading", { level: 1, name: DECK_NAME })
      ).toBeInTheDocument();
      expect(api.updateDeck).not.toHaveBeenCalled();
    });

    it("takes at most 200 characters", async () => {
      const user = userEvent.setup();
      await user.click(await openAtraxa());

      expect(
        screen.getByRole("textbox", { name: "Click to rename" })
      ).toHaveAttribute("maxLength", "200");
    });
  });

  // The page turns its single-key shortcuts off while the deck-name field is open. The field
  // unmounts when a rename ends, and React fires no blur for it, so every way out has to turn
  // them back on (I-37).
  describe("ending a rename", () => {
    it("turns the shortcuts back on when the player presses Escape: ? opens the shortcuts list", async () => {
      const user = userEvent.setup();
      await user.click(await openAtraxa());

      await user.keyboard("{Escape}");
      await user.keyboard("?");

      expect(
        await screen.findByRole("dialog", { name: "Keyboard Shortcuts" })
      ).toBeInTheDocument();
    });

    // The field unmounts, so focus would fall to the top of the page and a keyboard player would
    // tab back from there (WCAG 2.2 SC 2.4.3, https://www.w3.org/TR/WCAG22/#focus-order, read
    // 2026-11-26). The deck-name button is where the rename started.
    it("puts focus back on the deck name when the player presses Escape", async () => {
      const user = userEvent.setup();
      await user.click(await openAtraxa());

      await user.keyboard("{Escape}");

      expect(screen.getByRole("button", { name: DECK_NAME })).toHaveFocus();
    });

    it("saves once on Enter, puts focus back on the deck name and turns the shortcuts back on", async () => {
      const user = userEvent.setup();
      await user.click(await openAtraxa());
      await user.clear(
        screen.getByRole("textbox", { name: "Click to rename" })
      );
      await user.paste("Atraxa Tempo");

      await user.keyboard("{Enter}");

      expect(
        screen.getByRole("button", { name: "Atraxa Tempo" })
      ).toHaveFocus();
      await user.keyboard("?");
      expect(
        await screen.findByRole("dialog", { name: "Keyboard Shortcuts" })
      ).toBeInTheDocument();
      await waitFor(() =>
        expect(api.savedDeck(DECK_ID)?.name).toBe("Atraxa Tempo")
      );
      expect(api.updateDeck).toHaveBeenCalledTimes(1);
    });

    it("saves once from the Save button, puts focus back on the deck name and turns the shortcuts back on", async () => {
      const user = userEvent.setup();
      await user.click(await openAtraxa());
      await user.clear(
        screen.getByRole("textbox", { name: "Click to rename" })
      );
      await user.paste("Atraxa Tempo");

      await user.click(screen.getByRole("button", { name: "Save the name" }));

      expect(
        screen.getByRole("button", { name: "Atraxa Tempo" })
      ).toHaveFocus();
      await user.keyboard("?");
      expect(
        await screen.findByRole("dialog", { name: "Keyboard Shortcuts" })
      ).toBeInTheDocument();
      await waitFor(() =>
        expect(api.savedDeck(DECK_ID)?.name).toBe("Atraxa Tempo")
      );
      expect(api.updateDeck).toHaveBeenCalledTimes(1);
    });

    // The field and its Save button are one rename: focus moving between them keeps it open, so
    // a keyboard player can reach the button.
    it("keeps the rename open when the player tabs from the field to the Save button", async () => {
      const user = userEvent.setup();
      await user.click(await openAtraxa());
      await user.clear(
        screen.getByRole("textbox", { name: "Click to rename" })
      );
      await user.paste("Atraxa Tempo");

      await user.tab();

      expect(
        screen.getByRole("button", { name: "Save the name" })
      ).toHaveFocus();
      expect(
        screen.getByRole("textbox", { name: "Click to rename" })
      ).toHaveValue("Atraxa Tempo");
      expect(api.updateDeck).not.toHaveBeenCalled();
    });

    it("saves once when the player tabs past the Save button, and leaves focus on the next control", async () => {
      const user = userEvent.setup();
      await user.click(await openAtraxa());
      await user.clear(
        screen.getByRole("textbox", { name: "Click to rename" })
      );
      await user.paste("Atraxa Tempo");

      await user.tab();
      await user.tab();

      // The primary actions lead the toolbar since I-117 requirement 3.2.
      expect(screen.getByRole("button", { name: "Playtest" })).toHaveFocus();
      await user.keyboard("?");
      expect(
        await screen.findByRole("dialog", { name: "Keyboard Shortcuts" })
      ).toBeInTheDocument();
      await waitFor(() =>
        expect(api.savedDeck(DECK_ID)?.name).toBe("Atraxa Tempo")
      );
      expect(api.updateDeck).toHaveBeenCalledTimes(1);
    });

    it("saves once when the player shift-tabs out of the field, and leaves focus on the back link", async () => {
      const user = userEvent.setup();
      await user.click(await openAtraxa());
      await user.clear(
        screen.getByRole("textbox", { name: "Click to rename" })
      );
      await user.paste("Atraxa Tempo");

      await user.tab({ shift: true });

      expect(
        screen.getByRole("link", { name: "Back to my decks" })
      ).toHaveFocus();
      await user.keyboard("?");
      expect(
        await screen.findByRole("dialog", { name: "Keyboard Shortcuts" })
      ).toBeInTheDocument();
      await waitFor(() =>
        expect(api.savedDeck(DECK_ID)?.name).toBe("Atraxa Tempo")
      );
      expect(api.updateDeck).toHaveBeenCalledTimes(1);
    });

    // The Escape that cancels the rename is spent: the page's own Escape would clear the search.
    it("cancels from the Save button on Escape: keeps the saved name, sends nothing and puts focus back on the deck name", async () => {
      const user = userEvent.setup();
      await user.click(await openAtraxa());
      await user.clear(
        screen.getByRole("textbox", { name: "Click to rename" })
      );
      await user.paste("Atraxa Tempo");
      await user.tab();

      await user.keyboard("{Escape}");

      expect(screen.getByRole("button", { name: DECK_NAME })).toHaveFocus();
      expect(useUIStore.getState().searchClearSignal).toBe(0);
      expect(api.updateDeck).not.toHaveBeenCalled();
      await user.keyboard("?");
      expect(
        await screen.findByRole("dialog", { name: "Keyboard Shortcuts" })
      ).toBeInTheDocument();
    });

    it.each([
      ["Enter", "{Enter}"],
      ["Space", " "],
    ])(
      "saves once when the player presses %s on the Save button, and puts focus back on the deck name",
      async (_key, keys) => {
        const user = userEvent.setup();
        await user.click(await openAtraxa());
        await user.clear(
          screen.getByRole("textbox", { name: "Click to rename" })
        );
        await user.paste("Atraxa Tempo");
        await user.tab();

        await user.keyboard(keys);

        expect(
          screen.getByRole("button", { name: "Atraxa Tempo" })
        ).toHaveFocus();
        await user.keyboard("?");
        expect(
          await screen.findByRole("dialog", { name: "Keyboard Shortcuts" })
        ).toBeInTheDocument();
        await waitFor(() =>
          expect(api.savedDeck(DECK_ID)?.name).toBe("Atraxa Tempo")
        );
        expect(api.updateDeck).toHaveBeenCalledTimes(1);
      }
    );

    it("saves once when the player clicks outside the rename, and turns the shortcuts back on", async () => {
      const user = userEvent.setup();
      await user.click(await openAtraxa());
      await user.clear(
        screen.getByRole("textbox", { name: "Click to rename" })
      );
      await user.paste("Atraxa Tempo");

      await user.click(document.body);

      await user.keyboard("?");
      expect(
        await screen.findByRole("dialog", { name: "Keyboard Shortcuts" })
      ).toBeInTheDocument();
      await waitFor(() =>
        expect(api.savedDeck(DECK_ID)?.name).toBe("Atraxa Tempo")
      );
      expect(api.updateDeck).toHaveBeenCalledTimes(1);
    });

    // Safari and Firefox on macOS never focus a clicked button: without this, the field's blur
    // would save and close the row before the click lands, and focus would fall to the page.
    it("keeps focus in the field when the player presses the mouse on Save", async () => {
      const user = userEvent.setup();
      await user.click(await openAtraxa());

      const pressed = fireEvent.mouseDown(
        screen.getByRole("button", { name: "Save the name" })
      );

      expect(pressed).toBe(false);
    });
  });

  describe("the back link", () => {
    it("is named, offers a 24 by 24 px target and keeps the shared focus outline", async () => {
      await openAtraxa();

      const back = screen.getByRole("link", { name: "Back to my decks" });

      // `size-6` is 1.5rem, 24 px at the root font size: the minimum target of WCAG 2.2 SC 2.5.8
      // (https://www.w3.org/TR/WCAG22/#target-size-minimum, read 2026-11-26).
      expect(back).toHaveClass("size-6");
      expect(back).toHaveClass(...focusRingClassName.split(" "));
      expect(back.className).not.toMatch(HIDES_FOCUS_OUTLINE);
    });

    // I-40 requirement 2.2: an installed app has no browser toolbar, so the builder offers its own
    // way back to the deck library, a link rather than history.back(), named in the player's
    // language.
    it.each([
      { locale: "en", name: "Back to my decks", href: "/decks" },
      { locale: "fr", name: "Retour à mes decks", href: "/fr/decks" },
    ] as const)(
      "leads back to the deck library, named in the player's language ($locale)",
      async ({ locale, name, href }) => {
        await openAtraxa(locale);

        expect(screen.getByRole("link", { name })).toHaveAttribute(
          "href",
          href
        );
      }
    );
  });

  describe("the deck-name button", () => {
    // The name is the visible deck name, so speech input can say what it sees (WCAG 2.2
    // SC 2.5.3), and the description tells a screen reader what pressing it does.
    it("characterization: is named after the deck and described as renaming it", async () => {
      expect(await openAtraxa()).toHaveAccessibleDescription("Click to rename");
    });

    // I-64 requirement 4.5: a hover title held the end of a long name, which a finger never saw.
    it("gives a long name a second line under a finger, where the bar is 44 px high anyway", async () => {
      await openAtraxa();

      expect(screen.getByText(DECK_NAME)).toHaveClass(
        "[@media(pointer:coarse)]:line-clamp-2",
        "[@media(pointer:coarse)]:leading-tight",
        "[@media(pointer:coarse)]:whitespace-normal"
      );
    });

    it("shows its pencil at once on a screen that cannot hover", async () => {
      const deckName = await openAtraxa();

      expect(deckName.querySelector("svg")).toHaveClass(
        "[@media(hover:none)]:opacity-100"
      );
    });

    // A button's content is one label for a screen reader, so a heading inside it is not in the
    // page's outline, and the builder had no title to jump to (WCAG 2.2 SC 1.3.1, I-04).
    it("stands inside the page's title, which it does not hide", async () => {
      const deckName = await openAtraxa();

      expect(within(deckName).queryByRole("heading")).toBeNull();
      expect(deckName.closest("h1")).toHaveAccessibleName(DECK_NAME);
    });

    it("shows its pencil on keyboard focus as well as on hover", async () => {
      const deckName = await openAtraxa();

      // The pencil is decorative (lucide marks it aria-hidden), so it has no role to query by.
      const pencil = deckName.querySelector("svg");

      expect(pencil).toHaveClass(
        "opacity-0",
        "group-hover:opacity-100",
        "group-focus-visible:opacity-100"
      );
      expect(pencil).toHaveAttribute("aria-hidden", "true");
    });
  });

  // Below `sm` the bar shows their icons alone: `hidden` would take the word from a screen reader too.
  it.each(["Playtest", "Export"])(
    "keeps the name of %s for a screen reader on a phone",
    async (name) => {
      await openAtraxa();

      const label = within(screen.getByRole("button", { name })).getByText(
        name
      );

      expect(label).toHaveClass("max-sm:sr-only");
      expect(label).not.toHaveClass("hidden");
    }
  );

  describe("the deck-name field", () => {
    // The field shows only while it has focus, so its underline is a focus style. `--accent`
    // measured 2.76:1 on the dark surface (design audit S1); `--focus-ring` is held to 3:1 by
    // `src/styles/contrast.test.ts`.
    it("underlines the name in --focus-ring, never --accent, and keeps the shared outline", async () => {
      const user = userEvent.setup();
      await user.click(await openAtraxa());

      const field = screen.getByRole("textbox", { name: "Click to rename" });

      expect(field).toHaveClass("focus-visible:border-[var(--focus-ring)]");
      expect(field.className).not.toContain("var(--accent)");
      expect(field.className).not.toMatch(HIDES_FOCUS_OUTLINE);
    });
  });

  describe("the badge of an AI-generated deck", () => {
    it("is the two letters alone, coloured with theme tokens and no raw palette hue", async () => {
      api.seedDeck({
        ...emptyApiDeck(DECK_ID, DECK_NAME),
        isAIGenerated: true,
      });
      await openAtraxa();

      const badge = screen.getByText("AI");

      expect(badge.className).not.toMatch(RAW_PALETTE_HUE);
      expect(badge).toHaveClass(
        "bg-[var(--accent-soft)]",
        "text-[var(--accent-text)]"
      );
    });
  });
});

// I-24 bundle 6 (WCAG 1.3.1, 2.4.1): the skip link leads past the header, to the deck.
describe("builder page: the main landmark", () => {
  it("holds the deck's title bar and its panels, and leaves the site header out", async () => {
    const deckName = await openAtraxa();

    const main = screen.getByRole("main");

    expect(main).toHaveAttribute("id", "main-content");
    expect(main).toContainElement(deckName);
    expect(main).toContainElement(
      screen.getByRole("textbox", { name: /search/i })
    );
    expect(main).not.toContainElement(screen.getByRole("banner"));
  });
});

/*
 * I-117: on a phone the bars above the deck left room for one card. jsdom applies no style, so
 * these read the classes; `e2e/phone/builder-list.authed.spec.ts` counts the cards on screen.
 */
describe("builder page: what leaves its place above the deck's cards", () => {
  it("counts the deck in the summary bar alone, not in the title bar too", async () => {
    await openAtraxa();

    expect(screen.getByText("0 / 100")).toHaveClass("max-sm:hidden");
    expect(
      within(screen.getByRole("region", { name: "Deck summary" })).getByText(
        "0/100"
      )
    ).not.toHaveClass("max-sm:hidden");
  });

  it("says how old the data is once, at the top of the Stats, on every screen", async () => {
    await openAtraxa();

    const dataLine = screen.getByRole("note", { name: "Data as of" });

    expect(dataLine).toHaveTextContent(/^Rules: .+Prices: .+Card data: /);
    expect(dataLine.parentElement).not.toHaveClass("sm:hidden");
    expect(dataLine.parentElement?.nextElementSibling).toContainElement(
      screen.getByText("Deck details")
    );
  });
});
