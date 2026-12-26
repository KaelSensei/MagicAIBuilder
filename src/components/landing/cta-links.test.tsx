/**
 * Pins the classes of the landing's call-to-action links, drawn by the shared
 * button variants (master plan P1-50, audit com S-11): at most one filled
 * button per section, and quiet ones beside it. `toHaveClass` is a superset check, so
 * inert classes the shared base adds are tolerated.
 *
 * Sociable: the real Auth.js `SessionProvider` takes the session as a prop.
 * The one module replaced is `@/i18n/navigation`: next-intl's navigation
 * imports `next/navigation` without an extension, which Vitest cannot load
 * outside a bundler, so component tests use the shared typed stub.
 */
import type { ReactElement } from "react";
import { describe, it, expect, vi } from "vitest";
import { screen } from "@testing-library/react";
import type { Session } from "next-auth";
import { renderWithProviders } from "@/test/render";
import { FinalCta } from "./FinalCta";
import { Hero } from "./Hero";
import { LandingNavbar } from "./LandingNavbar";

// eslint-disable-next-line no-restricted-syntax -- the one seam left; the header says why and what removes it
vi.mock(
  import("@/i18n/navigation"),
  () => import("@/test/i18n-navigation-stub")
);

const SIGNED_IN: Session = {
  user: { id: "user-1" },
  expires: "2099-01-01T00:00:00.000Z",
};

/**
 * The filled button of the hero and of the closing call to action, for a
 * signed-in player: the one primary action, in `--accent` with its own label colour. Its focus is the
 * shared `--focus-ring` outline of the button (design audit S1).
 */
const CALL_TO_ACTION =
  "inline-flex items-center gap-1.5 rounded-[var(--radius-control)] bg-[var(--accent)] px-5 py-2.5 text-sm font-medium text-[var(--on-accent)] transition-colors hover:bg-[var(--accent-hover)] outline-[var(--focus-ring)] [outline-width:2px] outline-offset-2 focus-visible:outline-solid";

/** The filled button of the landing bar, smaller than the hero's, with the same focus outline. */
const NAVBAR_BUTTON =
  "inline-flex items-center rounded-[var(--radius-control)] bg-[var(--accent)] px-3.5 py-2 text-sm font-medium text-[var(--on-accent)] transition-colors hover:bg-[var(--accent-hover)] outline-[var(--focus-ring)] [outline-width:2px] outline-offset-2 focus-visible:outline-solid";

/** The quiet way in for a player who has an account, beside the bar's filled button. */
const NAVBAR_QUIET_LINK =
  "inline-flex items-center rounded-[var(--radius-control)] px-3.5 py-2 text-sm font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--accent-soft)] hover:text-[var(--text-primary)] outline-[var(--focus-ring)] [outline-width:2px] outline-offset-2 focus-visible:outline-solid";

function classesOf(list: string): readonly string[] {
  return list.split(" ");
}

function renderLanding(ui: ReactElement, session: Session | null) {
  return renderWithProviders(ui, { session });
}

describe("Hero", () => {
  // I-39 requirement 1.2: three starts of equal visual weight, so none is filled.
  it("offers a visitor three starts and fills none of them", () => {
    renderLanding(<Hero />, null);

    const starts = [
      screen.getByRole("link", { name: "Start a guest deck" }),
      screen.getByRole("link", { name: "Import a list" }),
      screen.getByRole("button", { name: "Open a sample deck" }),
    ];
    for (const start of starts) {
      expect(start).not.toHaveClass("bg-[var(--accent)]");
    }
  });

  it("sends a signed-in player to their decks with the same button, without the visitor's note", () => {
    renderLanding(<Hero />, SIGNED_IN);

    const start = screen.getByRole("link", { name: "Open my decks" });
    expect(start).toHaveAttribute("href", "/decks");
    expect(start).toHaveClass(...classesOf(CALL_TO_ACTION));
    expect(screen.queryByText(/No account needed/)).not.toBeInTheDocument();
  });
});

describe("FinalCta", () => {
  it("closes with the same button, spaced below the question", () => {
    renderLanding(<FinalCta />, SIGNED_IN);

    const start = screen.getByRole("link", { name: "Open my decks" });
    expect(start).toHaveAttribute("href", "/decks");
    expect(start).toHaveClass(...classesOf(CALL_TO_ACTION));
    expect(start.parentElement?.parentElement).toHaveClass("mt-8");
  });
});

describe("LandingNavbar", () => {
  it("offers a visitor the guest deck as the bar's filled button, beside a quiet way to sign in", () => {
    renderLanding(<LandingNavbar />, null);

    const guestDeck = screen.getByRole("link", { name: "Guest deck" });
    expect(guestDeck).toHaveAttribute("href", "/builder/guest");
    expect(guestDeck).toHaveClass(...classesOf(NAVBAR_BUTTON));
    const signIn = screen.getByRole("link", { name: "Sign in" });
    expect(signIn).toHaveAttribute("href", "/auth/signin");
    expect(signIn).toHaveClass(...classesOf(NAVBAR_QUIET_LINK));
  });

  // At 360 px the theme's three 44 px choices and two buttons do not share one
  // row; the page's first section starts the same guest deck (I-117 2.3, 6.1).
  it("leaves the guest deck to the page's first section on a phone", () => {
    renderLanding(<LandingNavbar />, null);

    expect(
      screen.getByRole("link", { name: "Guest deck" }).closest("li")
    ).toHaveClass("max-sm:hidden");
    expect(
      screen.getByRole("link", { name: "Sign in" }).closest("li")
    ).not.toHaveClass("max-sm:hidden");
  });

  it("sends a signed-in player to their decks with the bar's button, and drops the sign-in link", () => {
    renderLanding(<LandingNavbar />, SIGNED_IN);

    const myDecks = screen.getByRole("link", { name: "My Decks" });
    expect(myDecks).toHaveAttribute("href", "/decks");
    expect(myDecks).toHaveClass(...classesOf(NAVBAR_BUTTON));
    expect(
      screen.queryByRole("link", { name: "Sign in" })
    ).not.toBeInTheDocument();
  });

  // I-40 requirement 2.1: with the cover viewport the page draws under the status bar, so the
  // bar pads by the top inset on top of its own padding. It stays in the flow, so the
  // body's side padding keeps it off the notch in landscape and it adds no side inset of its own.
  it("pads by the top safe-area inset and leaves the sides to the body", () => {
    renderLanding(<LandingNavbar />, null);

    const bar = screen.getByRole("navigation", { name: "Landing navigation" });

    expect(bar).toHaveClass("safe-pt-3", "pb-3", "px-4", "md:px-8");
    expect(bar.className).not.toMatch(/safe-px-/);
  });
});
