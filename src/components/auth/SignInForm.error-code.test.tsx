/**
 * A sign-in that Auth.js refused: it sends the player back to
 * `/auth/signin?error=<code>`. The page says what the code means, in the
 * player's language, and never prints the code: the address could hold any
 * text.
 */
import { screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithProviders } from "@/test/render";
import { SignInForm } from "./SignInForm";

const address = vi.hoisted(() => ({ query: "" }));

vi.mock(import("next-auth/react"), () => ({ signIn: vi.fn() }));
vi.mock(import("next/navigation"), async (importOriginal) => {
  const original = await importOriginal();
  return {
    ...original,
    useSearchParams: () =>
      new original.ReadonlyURLSearchParams(new URLSearchParams(address.query)),
  };
});
beforeEach(() => {
  address.query = "";
});

describe("SignInForm opened after a refused sign-in", () => {
  it.each([
    [
      "OAuthAccountNotLinked",
      "en",
      "An account already exists for this email. Sign in with your email and password instead. Linking Google to an existing account is not available yet.",
    ],
    [
      "OAuthAccountNotLinked",
      "fr",
      "Un compte existe déjà pour cet e-mail. Connectez-vous plutôt avec votre e-mail et votre mot de passe. Il n’est pas encore possible de lier Google à un compte existant.",
    ],
    [
      "AccessDenied",
      "en",
      "This sign-in was refused. Try again, or use another way to sign in.",
    ],
    [
      "AccessDenied",
      "fr",
      "Cette connexion a été refusée. Réessayez, ou connectez-vous autrement.",
    ],
    ["CredentialsSignin", "fr", "E-mail ou mot de passe invalide"],
    ["Configuration", "en", "The sign-in did not work. Try again in a moment."],
    [
      "Appelez le 01 23 45 67 89",
      "fr",
      "La connexion n’a pas abouti. Réessayez dans un instant.",
    ],
  ] as const)("explains the code %s (%s)", (code, locale, message) => {
    address.query = new URLSearchParams({ error: code }).toString();

    renderWithProviders(<SignInForm />, { locale });

    expect(screen.getByRole("alert").textContent).toBe(message);
  });

  it("shows no error without a code", () => {
    renderWithProviders(<SignInForm />, { locale: "fr" });

    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});
