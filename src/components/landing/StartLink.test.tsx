/**
 * The landing's ways in: a visitor has three of equal weight, none needing an
 * account (I-39 requirement 1.2); a signed-in player opens their decks or a
 * sample.
 *
 * Sociable: the real Auth.js `SessionProvider` takes the session as a prop,
 * and the real next-intl `Link` carries the locale prefix. The classes of the
 * button are pinned in `cta-links.test.tsx`.
 */
import { screen } from "@testing-library/react";
import type { Session } from "next-auth";
import { describe, expect, it } from "vitest";
import { AppRouter } from "@/test/app-router";
import { renderWithProviders, type TestLocale } from "@/test/render";
import { StartLink } from "./StartLink";

const SIGNED_IN: Session = {
  user: { id: "user-1" },
  expires: "2099-01-01T00:00:00.000Z",
};

function renderStart(
  session: Session | null,
  locale: TestLocale = "en"
): HTMLElement {
  return renderWithProviders(
    <AppRouter>
      <StartLink className="mt-8" />
    </AppRouter>,
    { session, locale }
  ).container;
}

describe("StartLink", () => {
  it("offers a visitor three starts of the same weight, and says they take no account", () => {
    renderStart(null);

    const blank = screen.getByRole("link", { name: "Start a guest deck" });
    const list = screen.getByRole("link", { name: "Import a list" });
    const sample = screen.getByRole("button", { name: "Open a sample deck" });
    expect(blank).toHaveAttribute("href", "/builder/guest");
    expect(list).toHaveAttribute("href", "/builder/guest?start=import");
    expect(sample).toHaveAccessibleDescription(
      "The sample is Calling All Angels, an official Foundations Commander deck."
    );
    // The button adds the classes of its disabled state; the look is the links'.
    expect(list.className).toBe(blank.className);
    expect(sample).toHaveClass(...blank.className.split(" "));
    expect(screen.getByText(/^No account needed\./)).toBeInTheDocument();
  });

  it("opens their decks for a signed-in player, who needs no word about accounts", () => {
    renderStart(SIGNED_IN);

    expect(screen.getByRole("link", { name: "Open my decks" })).toHaveAttribute(
      "href",
      "/decks"
    );
    expect(
      screen.getByRole("button", { name: "Open a sample deck" })
    ).toBeInTheDocument();
    expect(screen.queryByText(/No account needed/)).not.toBeInTheDocument();
  });

  it("keeps a French visitor on the French site", () => {
    renderStart(null, "fr");

    expect(
      screen.getAllByRole("link").map((link) => link.getAttribute("href"))
    ).toEqual(["/fr/builder/guest", "/fr/builder/guest?start=import"]);
  });

  it("takes the spacing its section asks for", () => {
    expect(renderStart(null).firstElementChild).toHaveClass("mt-8", "flex");
  });
});
