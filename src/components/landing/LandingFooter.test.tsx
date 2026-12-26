/**
 * The landing page's footer, the one place every visitor reaches without a
 * session, leads to the install help (I-40 slice 3, requirement 2.5).
 *
 * Sociable: the real next-intl `Link` renders, so the href carries the locale
 * prefix a visitor follows.
 */
import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderWithIntl } from "@/test/render-with-intl";
import { LandingFooter } from "./LandingFooter";

describe("LandingFooter", () => {
  it.each([
    ["en", "Our methods", "/methods"],
    ["fr", "Nos méthodes", "/fr/methods"],
  ] as const)(
    "leads to how the figures are computed, in the reader's language: %s",
    (locale, name, href) => {
      renderWithIntl(<LandingFooter />, { locale });

      expect(screen.getByRole("link", { name })).toHaveAttribute("href", href);
    }
  );

  it.each([
    ["en", "Glossary", "/help/glossary"],
    ["fr", "Glossaire", "/fr/help/glossary"],
  ] as const)(
    "leads to the glossary in the reader's language: %s",
    (locale, name, href) => {
      renderWithIntl(<LandingFooter />, { locale });

      expect(screen.getByRole("link", { name })).toHaveAttribute("href", href);
    }
  );

  it("leads a signed-out visitor to the install help", () => {
    renderWithIntl(<LandingFooter />);

    expect(
      screen.getByRole("link", { name: "Install the app" })
    ).toHaveAttribute("href", "/install");
  });

  it("leads a French visitor to the French install help", () => {
    renderWithIntl(<LandingFooter />, { locale: "fr" });

    expect(
      screen.getByRole("link", { name: "Installer l’application" })
    ).toHaveAttribute("href", "/fr/install");
  });

  it.each([
    ["en", "What’s new", "/whats-new"],
    ["fr", "Nouveautés", "/fr/whats-new"],
  ] as const)(
    "leads to the release notes in the visitor's language: %s",
    (locale, name, href) => {
      renderWithIntl(<LandingFooter />, { locale });

      expect(screen.getByRole("link", { name })).toHaveAttribute("href", href);
    }
  );

  // I-40 requirement 2.1: at the end of a scroll the footer is the screen's bottom edge, so in an
  // installed app its last line keeps its 2rem above the home indicator.
  it("pads its bottom by the bottom safe-area inset", () => {
    renderWithIntl(<LandingFooter />);

    expect(screen.getByRole("contentinfo")).toHaveClass("pt-8", "safe-pb-8");
  });
});
