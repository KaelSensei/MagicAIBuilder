/**
 * What a password manager and a screen reader get from the sign-in and
 * sign-up forms (I-04 slice 14, accessibility bundle 4).
 *
 * - WCAG 1.3.5: each field names its purpose with `autoComplete`, so a
 *   password manager fills the right field and offers a new password on
 *   sign-up.
 * - I-61 requirement 5.2: a player can look at the password they typed, and
 *   paste one of any length; 5.1: the length rule is told before the form is
 *   sent, and counted on whole characters.
 * - WCAG 4.1.3: an error the form shows is an alert, so a screen reader says
 *   it without the player moving focus.
 *
 * Sociable: the real forms, the real shell and the real catalogs. MSW stands
 * in for the sign-up route. Auth.js's `signIn` is replaced (it would reach
 * the server), and `useSearchParams` has no app router in jsdom.
 */
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { setupMsw } from "@/test/msw";
import { renderWithProviders } from "@/test/render";
import { SignInForm } from "./SignInForm";
import { SignUpForm } from "./SignUpForm";

const SIGN_UP_ENDPOINT = "/api/auth/signup";

const server = setupMsw(
  http.post(SIGN_UP_ENDPOINT, () => HttpResponse.json({}, { status: 201 }))
);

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
      new original.ReadonlyURLSearchParams(new URLSearchParams()),
  };
});

beforeEach(() => {
  signIn.mockReset();
});

// I-24 bundle 6 (WCAG 1.3.1, 2.4.1): both pages are the shell and nothing else, so the shell holds
// their main landmark, the target of the skip link.
describe("the main landmark of the account pages", () => {
  it.each([
    { page: "sign-in", form: <SignInForm /> },
    { page: "sign-up", form: <SignUpForm /> },
  ])("holds the $page form and is where the skip link leads", ({ form }) => {
    renderWithProviders(form);

    const main = screen.getByRole("main");

    expect(main).toContainElement(screen.getByLabelText("Password"));
    expect(main).toHaveAttribute("id", "main-content");
  });
});

describe("SignInForm — autocomplete", () => {
  it("the sign-in password field asks for the current password", () => {
    renderWithProviders(<SignInForm />);

    expect(screen.getByLabelText("Password")).toHaveAttribute(
      "autocomplete",
      "current-password"
    );
  });

  it("the sign-in email field asks for the player's address, or a passkey", () => {
    renderWithProviders(<SignInForm />);

    expect(screen.getByLabelText("Email")).toHaveAttribute(
      "autocomplete",
      "username webauthn"
    );
  });
});

/*
 * I-40 requirement 2.2: an installed app has no browser toolbar, and one opened on a private page
 * lands on sign-in with no history behind it. Sign-in offers its own way back to the home page,
 * named in the player's language.
 */
describe("SignInForm — way back", () => {
  it.each([
    { locale: "en", name: "Back to home", href: "/" },
    { locale: "fr", name: "Retour à l’accueil", href: "/fr" },
  ] as const)(
    "links back to the home page of the player's locale ($locale)",
    ({ locale, name, href }) => {
      renderWithProviders(<SignInForm />, { locale });

      expect(screen.getByRole("link", { name })).toHaveAttribute("href", href);
    }
  );
});

describe("SignInForm — errors", () => {
  it("a sign-in failure is announced as an alert", async () => {
    signIn.mockResolvedValue({ error: "CredentialsSignin" });
    renderWithProviders(<SignInForm />);
    await userEvent.type(screen.getByLabelText("Email"), "ada@example.test");
    await userEvent.type(screen.getByLabelText("Password"), "wrong password");

    await userEvent.click(screen.getByRole("button", { name: "Sign In" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Invalid email or password"
    );
  });
});

describe("SignUpForm — errors", () => {
  it("a sign-up failure is announced as an alert", async () => {
    server.use(
      http.post(SIGN_UP_ENDPOINT, () =>
        HttpResponse.json(
          { error: "An account with this email already exists" },
          { status: 409 }
        )
      )
    );
    renderWithProviders(<SignUpForm />);
    await userEvent.type(screen.getByLabelText("Name"), "Ada");
    await userEvent.type(screen.getByLabelText("Email"), "ada@example.test");
    await userEvent.type(
      screen.getByLabelText("Password"),
      "correct horse battery"
    );

    await userEvent.click(
      screen.getByRole("button", { name: "Create Account" })
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "An account with this email already exists"
    );
  });

  it("shows no alert before anything went wrong", () => {
    renderWithProviders(<SignUpForm />);

    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});

describe("SignUpForm — autocomplete", () => {
  it.each([
    { label: "Name", purpose: "name" },
    { label: "Email", purpose: "email" },
    { label: "Password", purpose: "new-password" },
  ])("the sign-up $label field asks for $purpose", ({ label, purpose }) => {
    renderWithProviders(<SignUpForm />);

    expect(screen.getByLabelText(label)).toHaveAttribute(
      "autocomplete",
      purpose
    );
  });
});

describe("the password field", () => {
  it.each([
    {
      form: "sign-in",
      ui: <SignInForm />,
      locale: "en",
      label: "Password",
      show: "Show password",
    },
    {
      form: "sign-up",
      ui: <SignUpForm />,
      locale: "en",
      label: "Password",
      show: "Show password",
    },
    {
      form: "sign-in",
      ui: <SignInForm />,
      locale: "fr",
      label: "Mot de passe",
      show: "Afficher le mot de passe",
    },
    {
      form: "sign-up",
      ui: <SignUpForm />,
      locale: "fr",
      label: "Mot de passe",
      show: "Afficher le mot de passe",
    },
  ] as const)(
    "shows and hides what was typed on $form ($locale), and says which it is",
    async ({ ui, locale, label, show }) => {
      renderWithProviders(ui, { locale });
      const field = screen.getByLabelText(label);
      const toggle = screen.getByRole("button", { name: show });
      await userEvent.type(field, "seen");

      expect(field).toHaveAttribute("type", "password");
      expect(toggle).toHaveAttribute("aria-pressed", "false");

      await userEvent.click(toggle);
      expect(field).toHaveAttribute("type", "text");
      expect(toggle).toHaveAttribute("aria-pressed", "true");
      expect(field).toHaveValue("seen");

      await userEvent.click(toggle);
      expect(field).toHaveAttribute("type", "password");
      expect(signIn).not.toHaveBeenCalled();
    }
  );

  it("keeps a shown password away from the spelling checker, which may send text to a server", () => {
    renderWithProviders(<SignInForm />);

    expect(screen.getByLabelText("Password")).toHaveAttribute(
      "spellcheck",
      "false"
    );
  });

  it("is hidden again while the form is sent", async () => {
    signIn.mockReturnValue(new Promise(() => undefined));
    renderWithProviders(<SignInForm />);
    await userEvent.type(screen.getByLabelText("Email"), "ada@example.test");
    await userEvent.type(screen.getByLabelText("Password"), "correct horse");
    await userEvent.click(
      screen.getByRole("button", { name: "Show password" })
    );

    await userEvent.click(screen.getByRole("button", { name: "Sign In" }));

    expect(screen.getByLabelText("Password")).toHaveAttribute(
      "type",
      "password"
    );
  });
});

describe("SignInForm — an older, shorter password", () => {
  it("is sent as typed", async () => {
    signIn.mockResolvedValue({ error: "CredentialsSignin" });
    renderWithProviders(<SignInForm />);
    await userEvent.type(screen.getByLabelText("Email"), "ada@example.test");
    await userEvent.type(screen.getByLabelText("Password"), "8 chars!");

    await userEvent.click(screen.getByRole("button", { name: "Sign In" }));

    expect(signIn).toHaveBeenCalledWith(
      "credentials",
      expect.objectContaining({ password: "8 chars!" })
    );
  });
});

describe("SignUpForm — the length of a password", () => {
  async function submitPasting(password: string): Promise<() => number> {
    let requests = 0;
    server.use(
      http.post(SIGN_UP_ENDPOINT, () => {
        requests += 1;
        return HttpResponse.json({}, { status: 409 });
      })
    );
    renderWithProviders(<SignUpForm />);
    await userEvent.type(screen.getByLabelText("Name"), "Ada");
    await userEvent.type(screen.getByLabelText("Email"), "ada@example.test");
    await userEvent.click(screen.getByLabelText("Password"));
    await userEvent.paste(password);
    await userEvent.click(
      screen.getByRole("button", { name: "Create Account" })
    );
    return () => requests;
  }

  it("is told with the field, before anything is sent", () => {
    renderWithProviders(<SignUpForm />);

    expect(screen.getByLabelText("Password")).toHaveAccessibleDescription(
      "12 to 128 characters. A few words together work well."
    );
  });

  it.each([
    { length: "11 characters", password: "a".repeat(11) },
    { length: "11 emoji", password: "🂡".repeat(11) },
    { length: "129 characters", password: "a".repeat(129) },
  ])(
    "stops $length, says why and goes back to the field",
    async ({ password }) => {
      const requests = await submitPasting(password);

      expect(await screen.findByRole("alert")).toHaveTextContent(
        "Choose a password of 12 to 128 characters."
      );
      const field = screen.getByLabelText("Password");
      expect(field).toHaveFocus();
      expect(field).toBeInvalid();
      expect(field).toHaveValue(password);
      expect(requests()).toBe(0);
    }
  );

  it("sends a pasted password of 128 characters", async () => {
    const requests = await submitPasting("🂡".repeat(128));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "An account with this email already exists."
    );
    expect(requests()).toBe(1);
  });
});
