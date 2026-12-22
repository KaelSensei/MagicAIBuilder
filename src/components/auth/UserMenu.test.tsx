import React from "react";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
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

describe("UserMenu links", () => {
  it("leads a signed-in player to their statistics (I-60 slice 2)", async () => {
    renderMenu("fr");

    await userEvent.click(
      screen.getByRole("button", { name: "Menu utilisateur" })
    );

    expect(
      screen.getByRole("link", { name: "Mes statistiques" })
    ).toHaveAttribute("href", "/stats");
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
