/**
 * The start panel's own contract: what each action is called and explains, and
 * how large it is under a finger. What the actions do is the builder's, tested
 * in `app/[locale]/builder/[deckId]/page.start-panel.test.tsx`.
 *
 * Sociable: the real panel and the real catalogs, English and French. jsdom
 * applies no media query, so the touch target is read from its classes.
 *
 * @see docs/product/specs/i39-first-run-activation-and-measurement.md 3.1 to 3.3
 */
import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { renderWithProviders, type TestLocale } from "@/test/render";
import { AppRouter } from "@/test/app-router";
import { StartPanel } from "./StartPanel";

function renderPanel(
  leadsWithCommander: boolean,
  locale: TestLocale = "en"
): void {
  renderWithProviders(
    <AppRouter>
      <StartPanel
        leadsWithCommander={leadsWithCommander}
        onSearch={vi.fn()}
        onImport={vi.fn()}
        onSampleOpened={vi.fn()}
        onDismiss={vi.fn()}
      />
    </AppRouter>,
    { locale, session: null }
  );
}

describe("StartPanel", () => {
  it.each([
    {
      locale: "en",
      name: "Choose a commander",
      hint: "Search the cards that can lead a deck.",
    },
    {
      locale: "fr",
      name: "Choisir un commandant",
      hint: "Cherchez les cartes qui peuvent mener un deck.",
    },
  ] as const)(
    "names the commander step and explains it, in $locale",
    ({ locale, name, hint }) => {
      renderPanel(true, locale);

      expect(screen.getByRole("button", { name })).toHaveAccessibleDescription(
        hint
      );
    }
  );

  it("speaks of cards, not of a commander, in a format that has none", () => {
    renderPanel(false);

    expect(
      screen.getByRole("button", { name: "Search for cards" })
    ).toHaveAccessibleDescription(
      "Look up any card by name and add it to the deck."
    );
    expect(
      screen.queryByRole("button", { name: /commander/i })
    ).not.toBeInTheDocument();
  });

  it.each([
    {
      locale: "en",
      name: "Sample: Tramplesaurus Rex",
      hint: "Big green creatures. An official Foundations Commander deck of October 2, 2026, opened as your own copy.",
    },
    {
      locale: "fr",
      name: "Exemple : Tramplesaurus Rex",
      hint: "De grosses créatures vertes. Un deck officiel Foundations Commander du 2 octobre 2026, ouvert en copie à vous.",
    },
  ] as const)(
    "says what a sample is and where it comes from, in $locale",
    ({ locale, name, hint }) => {
      renderPanel(true, locale);

      expect(screen.getByRole("button", { name })).toHaveAccessibleDescription(
        hint
      );
    }
  );

  it("gives its dismiss button a 44 px target on a coarse pointer", () => {
    renderPanel(true);

    expect(
      screen.getByRole("button", { name: "Dismiss the start panel" })
    ).toHaveClass(
      "[@media(pointer:coarse)]:min-h-11",
      "[@media(pointer:coarse)]:min-w-11"
    );
  });
});
