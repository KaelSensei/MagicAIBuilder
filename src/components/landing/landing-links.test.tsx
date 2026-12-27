/**
 * Everything a visitor without an account can press on the landing page, and
 * where it leads (I-39 requirement 1.3): each link works signed out, or its
 * own words say that it needs an account.
 *
 * Sociable: the whole page, the real catalogs, the real next-intl `Link` and
 * the public-path policy the middleware reads. A new link joins the inventory
 * below; one to a page that needs a session fails the policy test until its
 * words say so.
 */
import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { isPublicPagePath, stripLocalePrefix } from "@/lib/auth/public-paths";
import { AppRouter } from "@/test/app-router";
import { renderWithProviders, type TestLocale } from "@/test/render";
import { LandingPage } from "./LandingPage";

/** An address no link of the page has, to resolve the relative ones against. */
const ORIGIN = "https://landing.test";

/** The word that announces an account, in each test language. */
const ACCOUNT_WORD: Readonly<Record<TestLocale, RegExp>> = {
  en: /\baccount\b/i,
  fr: /\bcompte\b/i,
};

/** The accessible name and the address of a link. */
interface LandingLink {
  readonly name: string;
  readonly href: string;
}

function renderSignedOut(locale: TestLocale): void {
  renderWithProviders(
    <AppRouter path={`/${locale}`}>
      <LandingPage />
    </AppRouter>,
    { session: null, locale }
  );
}

function landingLinks(): readonly LandingLink[] {
  return screen.getAllByRole("link").map((link) => ({
    name: link.getAttribute("aria-label") ?? link.textContent ?? "",
    href: link.getAttribute("href") ?? "",
  }));
}

/** Whether the link stays inside the app, on a page a visitor cannot open. */
function needsAccount({ href }: LandingLink): boolean {
  const url = new URL(href, ORIGIN);
  return (
    url.origin === ORIGIN && !isPublicPagePath(stripLocalePrefix(url.pathname))
  );
}

describe("the landing page, signed out", () => {
  it.each(["en", "fr"] as const)(
    "leads nowhere that needs an account without saying so (%s)",
    (locale) => {
      renderSignedOut(locale);

      const unannounced = landingLinks()
        .filter(needsAccount)
        .filter(({ name }) => !ACCOUNT_WORD[locale].test(name));

      expect(unannounced).toEqual([]);
    }
  );

  it("offers these links and no other", () => {
    renderSignedOut("en");

    expect(landingLinks().map(({ name, href }) => [name, href])).toEqual([
      ["MagicAIBuilder", "#top"],
      ["Sign in", "/auth/signin"],
      ["Guest deck", "/builder/guest"],
      ["Start a guest deck", "/builder/guest"],
      ["Import a list", "/builder/guest?start=import"],
      ["Open the guest builder", "/builder/guest"],
      ["Open your collection, with an account", "/collection"],
      ["Browse the official precons", "/precons"],
      ["Browse Game Changers", "/rules/game-changers"],
      ["Read comprehensive rules", "/rules/comprehensive"],
      ["Start a guest deck", "/builder/guest"],
      ["Import a list", "/builder/guest?start=import"],
      ["What’s new", "/whats-new"],
      ["Glossary", "/help/glossary"],
      ["Our methods", "/methods"],
      ["Report a problem", "/report-problem?page=%2F"],
      ["Install the app", "/install"],
      ["Scryfall", "https://scryfall.com"],
    ]);
  });

  // Community decks have no page of their own: they open from a deck, by its commander.
  it("says where the community's decks are read", () => {
    renderSignedOut("fr");

    expect(
      screen.getByText(
        /Ouvrez un deck pour voir les decks publics du même commandant/
      )
    ).toBeInTheDocument();
  });

  it("has these buttons and no other, none of which needs an account", () => {
    renderSignedOut("en");

    expect(
      screen
        .getAllByRole("button")
        .map(
          (button) => button.getAttribute("aria-label") ?? button.textContent
        )
    ).toEqual([
      "Use light theme",
      "Use dark theme",
      "Use system theme",
      "Open a sample deck",
      "Draw another hand",
      "Open a sample deck",
    ]);
  });
});
