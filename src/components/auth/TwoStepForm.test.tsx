/**
 * The second step of a sign-in as a player meets it: how the first one leads to
 * it, what it asks, and what each refusal says (I-61 requirement 4.4).
 *
 * Sociable: the real forms, shell and catalogues. Auth.js's `signIn` is
 * replaced: it would reach the server.
 */
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { leadsToSecondStep } from "@/lib/auth/two-step/second-step-page";
import { renderWithProviders, type TestLocale } from "@/test/render";
import { SignInForm } from "./SignInForm";
import { TwoStepForm } from "./TwoStepForm";

const { signIn } = vi.hoisted(() => ({ signIn: vi.fn() }));
vi.mock(import("next-auth/react"), async (importOriginal) => ({
  ...(await importOriginal()),
  signIn,
}));
vi.mock(import("next/navigation"), async (importOriginal) => {
  const original = await importOriginal();
  return {
    ...original,
    useSearchParams: () =>
      new original.ReadonlyURLSearchParams(
        new URLSearchParams({ callbackUrl: "/collection" })
      ),
  };
});

const HERE = "http://localhost:3000/auth/two-step";
const location = { href: HERE, pathname: "/auth/two-step" };

beforeEach(() => {
  location.href = HERE;
  signIn.mockReset().mockResolvedValue({ error: undefined });
  vi.stubGlobal("location", location);
});
afterEach(() => vi.unstubAllGlobals());

const refuseWith = (code: string) =>
  signIn.mockResolvedValue({ error: "CredentialsSignin", code });

function open(canCheckApps = true, locale: TestLocale = "en") {
  renderWithProviders(
    <TwoStepForm callbackUrl="/collection" canCheckApps={canCheckApps} />,
    { locale }
  );
}
const appCode = () => screen.getByLabelText("Code from your app");
const recoveryCode = () => screen.getByLabelText("Recovery code");

describe("the sign-in page, when a second step waits", () => {
  it.each<[TestLocale, string, RegExp, string]>([
    ["en", "Email", /^Sign In$/, "/auth/two-step?callbackUrl=%2Fcollection"],
    [
      "fr",
      "E-mail",
      /^Se connecter$/,
      "/fr/auth/two-step?callbackUrl=%2Fcollection",
    ],
  ])(
    "goes there in %s, and remembers where the player was going",
    async (locale, email, submit, page) => {
      signIn.mockResolvedValue({
        error: undefined,
        url: "http://localhost:3000/auth/two-step?callbackUrl=%2Fdecks",
      });
      renderWithProviders(<SignInForm />, { locale });
      await userEvent.type(screen.getByLabelText(email), "ada@test.com");
      await userEvent.type(
        screen.getByLabelText(/^(Password|Mot de passe)$/),
        "secret"
      );
      await userEvent.click(screen.getByRole("button", { name: submit }));

      await waitFor(() => expect(location.href).toBe(page));
    }
  );

  it.each([
    ["http://localhost:3000/auth/two-step", true],
    ["/auth/two-step?callbackUrl=%2Fdecks", true],
    ["http://localhost:3000/decks?from=/auth/two-step", false],
    [null, false],
    [undefined, false],
  ])("reads %s as waiting: %s", (url, waits) => {
    expect(leadsToSecondStep(url)).toBe(waits);
  });
});

describe("the page of the second step", () => {
  it("sends the code of the app, then opens the page the player was going to", async () => {
    open();
    expect(appCode()).toHaveAttribute("autocomplete", "one-time-code");
    expect(appCode()).toHaveAttribute("inputmode", "numeric");

    await userEvent.type(appCode(), "123456{Enter}");

    await waitFor(() => expect(location.href).toBe("/collection"));
    expect(signIn).toHaveBeenCalledWith("second-step", {
      code: "123456",
      redirect: false,
      callbackUrl: "/collection",
    });
  });

  it("takes a recovery code instead, in a field that takes letters", async () => {
    open();
    await userEvent.type(appCode(), "12");
    await userEvent.click(
      screen.getByRole("button", { name: "Use a recovery code instead" })
    );

    expect(recoveryCode()).toHaveFocus();
    expect(recoveryCode()).toHaveValue("");
    expect(recoveryCode()).toHaveAttribute("inputmode", "text");
    await userEvent.type(recoveryCode(), "ABCD-EFGH{Enter}");
    await waitFor(() => expect(location.href).toBe("/collection"));
  });

  it("leads back to the sign-in page, where a passkey needs no code", () => {
    open();
    expect(
      screen.getByRole("link", { name: "Sign in another way" })
    ).toHaveAttribute("href", "/auth/signin?callbackUrl=%2Fcollection");
    expect(screen.getByText(/A passkey opens your account/)).toBeVisible();
  });

  it.each([
    ["wrong-code", /not right, or it has already been used/],
    ["wait", /Too many wrong codes/],
    ["codes-unavailable", /does not let anyone in without a second step/],
    ["credentials", /could not be checked/],
  ])("says why after %s, and keeps the keyboard", async (code, words) => {
    refuseWith(code);
    open();
    await userEvent.type(appCode(), "123456{Enter}");

    expect(await screen.findByRole("alert")).toHaveTextContent(words);
    expect(appCode()).toHaveFocus();
    expect(location.href).toBe(HERE);
  });

  it("says that the server could not be reached", async () => {
    signIn.mockRejectedValue(new Error("offline"));
    open();
    await userEvent.type(appCode(), "123456{Enter}");
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "could not be checked"
    );
  });

  it("starts again once the sign-in that waited is over", async () => {
    refuseWith("expired");
    open();
    await userEvent.type(appCode(), "123456{Enter}");

    expect(
      await screen.findByRole("link", { name: "Back to sign-in" })
    ).toHaveAttribute("href", "/auth/signin?callbackUrl=%2Fcollection");
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  });

  it("asks for a recovery code at once when the server cannot check an app", () => {
    open(false);
    expect(recoveryCode()).toBeVisible();
    expect(screen.getByRole("alert")).toHaveTextContent(
      "The site cannot check the codes of your app for now"
    );
    expect(
      screen.queryByRole("button", { name: /my app/ })
    ).not.toBeInTheDocument();
  });

  it("speaks French", () => {
    open(true, "fr");
    expect(screen.getByText("Deuxième étape")).toBeVisible();
    expect(screen.getByLabelText("Code de votre application")).toBeVisible();
  });
});
