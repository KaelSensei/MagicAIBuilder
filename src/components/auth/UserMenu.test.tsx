import { existsSync } from "node:fs";
import { join } from "node:path";
import React from "react";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { signOut } from "next-auth/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { aDeviceWithASavedDeck } from "@/lib/offline/testing/session-change";
import { renderWithIntl } from "@/test/render-with-intl";
import { UserMenu } from "./UserMenu";

vi.mock(import("next-auth/react"), () => ({
  useSession: () => ({
    status: "authenticated",
    data: {
      user: {
        id: "player-1",
        name: null,
        email: "player@example.test",
        image: "https://example.test/a.png",
      },
      expires: "2099-01-01T00:00:00.000Z",
    },
    update: vi.fn(),
  }),
  signOut: vi.fn(),
}));
vi.mock(import("@/components/onboarding/OnboardingProvider"), () => ({
  useOnboardingContext: () => ({
    startPanelWanted: false,
    dismissStartPanel: vi.fn(),
    resetOnboarding: vi.fn(),
  }),
}));
vi.mock(
  import("@/i18n/navigation"),
  () => import("@/test/i18n-navigation-stub")
);

function renderMenu(locale: "en" | "fr") {
  renderWithIntl(<UserMenu />, { locale });
}

describe("UserMenu sign-out", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("deletes the deck saved on this device before the session ends (I-19)", async () => {
    const device = aDeviceWithASavedDeck();
    vi.mocked(signOut).mockImplementation(device.changeSession);
    renderMenu("en");

    await userEvent.click(screen.getByRole("button", { name: "User menu" }));
    await userEvent.click(screen.getByRole("button", { name: "Sign Out" }));

    await waitFor(() => expect(device.heldAtChange).toEqual([[]]));
    expect(signOut).toHaveBeenCalledWith({ callbackUrl: "/auth/signin" });
  });
});

describe("UserMenu list", () => {
  it("opens towards the page in the phone menu, where the avatar stands on the left (I-117)", async () => {
    renderMenu("en");

    await userEvent.click(screen.getByRole("button", { name: "User menu" }));

    // The closest positioned box of the entries is the list itself.
    const list = screen
      .getByRole("link", { name: "Account" })
      .closest(".absolute");
    expect(list).toHaveClass("left-0", "lg:left-auto", "lg:right-0");
  });
});

/** Whether the app has a page at a locale-free address without parameters. */
function hasPage(href: string): boolean {
  return existsSync(join("src/app/[locale]", href, "page.tsx"));
}

describe("UserMenu links", () => {
  it("leads nowhere to a page that does not exist", async () => {
    renderMenu("en");

    await userEvent.click(screen.getByRole("button", { name: "User menu" }));

    const addresses = screen
      .getAllByRole("link")
      .map((link) => link.getAttribute("href") ?? "");
    expect(addresses).toContain("/profile");
    expect(addresses.filter((href) => !hasPage(href))).toEqual([]);
  });

  it("leads a signed-in player to their statistics (I-60 slice 2)", async () => {
    renderMenu("fr");

    await userEvent.click(
      screen.getByRole("button", { name: "Menu utilisateur" })
    );

    expect(
      screen.getByRole("link", { name: "Mes statistiques" })
    ).toHaveAttribute("href", "/stats");
  });

  it.each([
    ["Decks enregistrés", "/saved-decks"],
    ["Notifications", "/settings/notifications"],
  ])("leads a signed-in player to %s", async (name, href) => {
    renderMenu("fr");

    await userEvent.click(
      screen.getByRole("button", { name: "Menu utilisateur" })
    );

    expect(screen.getByRole("link", { name })).toHaveAttribute("href", href);
  });

  it("the menu links to /settings/account (I-38 slice 5)", async () => {
    renderMenu("en");

    await userEvent.click(screen.getByRole("button", { name: "User menu" }));

    expect(screen.getByRole("link", { name: "Account" })).toHaveAttribute(
      "href",
      "/settings/account"
    );
  });

  it("leads a signed-in player to the install help, next to the settings pages (I-40 slice 3)", async () => {
    renderMenu("en");

    await userEvent.click(screen.getByRole("button", { name: "User menu" }));

    expect(
      screen.getByRole("link", { name: "Install the app" })
    ).toHaveAttribute("href", "/install");
  });

  it("names the install help link in French", async () => {
    renderMenu("fr");

    await userEvent.click(
      screen.getByRole("button", { name: "Menu utilisateur" })
    );

    expect(
      screen.getByRole("link", { name: "Installer l’application" })
    ).toHaveAttribute("href", "/install");
  });

  it("names the account link in French", async () => {
    renderMenu("fr");

    await userEvent.click(
      screen.getByRole("button", { name: "Menu utilisateur" })
    );

    expect(screen.getByRole("link", { name: "Compte" })).toHaveAttribute(
      "href",
      "/settings/account"
    );
  });
});

// An account without a display name fell back to the English alt "Avatar".
describe("UserMenu avatar", () => {
  it("describes a nameless account's picture in French", () => {
    renderMenu("fr");

    expect(
      screen.getByRole("img", { name: "Photo de profil" })
    ).toBeInTheDocument();
  });

  it("describes a nameless account's picture in English", () => {
    renderMenu("en");

    expect(screen.getByRole("img", { name: "Avatar" })).toBeInTheDocument();
  });
});
