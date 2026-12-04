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
});
