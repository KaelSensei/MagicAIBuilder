/**
 * The landing's call to action, one link with two destinations: a visitor
 * starts a guest deck, a signed-in player opens their decks.
 *
 * Sociable: the real Auth.js `SessionProvider` takes the session as a prop,
 * and the real next-intl `Link` carries the locale prefix. The classes of the
 * button are pinned in `cta-links.test.tsx`.
 */
import { screen } from "@testing-library/react";
import type { Session } from "next-auth";
import { describe, expect, it } from "vitest";
import { renderWithProviders } from "@/test/render";
import { StartLink } from "./StartLink";

const SIGNED_IN: Session = {
  user: { id: "user-1" },
  expires: "2099-01-01T00:00:00.000Z",
};

describe("StartLink", () => {
  it("starts a guest deck for a visitor, and says it takes no account", () => {
    renderWithProviders(<StartLink />, { session: null });

    expect(
      screen.getByRole("link", { name: "Start a guest deck" })
    ).toHaveAttribute("href", "/builder/guest");
    expect(screen.getByText("No account needed.")).toBeInTheDocument();
  });

  it("opens their decks for a signed-in player, who needs no word about accounts", () => {
    renderWithProviders(<StartLink />, { session: SIGNED_IN });

    expect(screen.getByRole("link", { name: "Open my decks" })).toHaveAttribute(
      "href",
      "/decks"
    );
    expect(screen.queryByText("No account needed.")).not.toBeInTheDocument();
  });

  it("keeps a French visitor on the French site", () => {
    renderWithProviders(<StartLink />, { session: null, locale: "fr" });

    expect(screen.getByRole("link")).toHaveAttribute(
      "href",
      "/fr/builder/guest"
    );
  });

  it("takes the spacing its section asks for", () => {
    const { container } = renderWithProviders(<StartLink className="mt-8" />, {
      session: null,
    });

    expect(container.firstElementChild).toHaveClass("mt-8", "flex");
  });
});
