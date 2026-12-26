import { screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithIntl, type TestLocale } from "@/test/render-with-intl";
import { GuestDeckNotice } from "./GuestDeckNotice";

const { session } = vi.hoisted(() => ({
  session: { status: "unauthenticated" },
}));
vi.mock("next-auth/react", () => ({ useSession: () => session }));

/**
 * The notice used to promise that an account would "keep it safe", while
 * nothing ever copied the guest deck into the account.
 */
describe("GuestDeckNotice", () => {
  beforeEach(() => {
    session.status = "unauthenticated";
  });

  it("says the deck lives in this browser and what an account changes", () => {
    renderWithIntl(<GuestDeckNotice />);

    expect(screen.getByRole("complementary")).toHaveTextContent(
      "Saved in this browser only. Once you have an account, you can save it there and open it anywhere."
    );
    expect(screen.queryByText(/keep it safe/)).toBeNull();
  });

  it.each<[TestLocale, string, string]>([
    ["en", "Create account", "/auth/signup?callbackUrl=%2Fbuilder%2Fguest"],
    [
      "fr",
      "Créer un compte",
      "/fr/auth/signup?callbackUrl=%2Ffr%2Fbuilder%2Fguest",
    ],
  ])(
    "brings a new account back to the guest builder, in its language (%s)",
    (locale, name, href) => {
      renderWithIntl(<GuestDeckNotice />, { locale });

      expect(screen.getByRole("link", { name })).toHaveAttribute("href", href);
    }
  );

  it("says the same honestly in French", () => {
    renderWithIntl(<GuestDeckNotice />, { locale: "fr" });

    expect(screen.getByRole("complementary")).toHaveTextContent(
      "Enregistré uniquement dans ce navigateur. Avec un compte, vous pourrez l’y enregistrer et l’ouvrir partout."
    );
  });

  it("stands aside once signed in, where the offer to save the deck takes over", () => {
    session.status = "authenticated";

    renderWithIntl(<GuestDeckNotice />);

    expect(screen.queryByRole("link", { name: "Create account" })).toBeNull();
  });
});
