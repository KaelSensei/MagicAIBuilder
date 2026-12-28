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
      "An account already exists for this email. Sign in the way you usually do. You can then link Google in your account settings, on the Security page.",
    ],
    [
      "OAuthAccountNotLinked",
      "fr",
      "Un compte existe déjà pour cet e-mail. Connectez-vous comme d’habitude. Vous pourrez ensuite lier Google dans les réglages de votre compte, page Sécurité.",
    ],
    [
      "OtherGoogleAccount",
      "en",
      "This Google account does not open the account you are signed in to. You can link it in your account settings, on the Security page. To use another account, sign out first.",
    ],
    [
      "OtherGoogleAccount",
      "fr",
      "Ce compte Google n’ouvre pas le compte auquel vous êtes connecté. Vous pouvez le lier dans les réglages de votre compte, page Sécurité. Pour utiliser un autre compte, déconnectez-vous d’abord.",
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
