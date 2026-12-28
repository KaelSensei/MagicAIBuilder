/**
 * The password on Settings → Security as a player changes it: what the form
 * asks, sends and tells, and where the keyboard goes.
 *
 * Sociable: the real section, fields, request and catalogues. MSW stands in for
 * the server, which remembers what it was sent.
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import type { AccountSecurity } from "@/lib/auth/account-security/security-contract";
import { setupMsw } from "@/test/msw";
import { renderWithProviders, type TestLocale } from "@/test/render";
import { PasswordSection } from "./PasswordSection";
import { SecuritySettings } from "./SecuritySettings";

const ENDPOINT = "/api/user/password";
const OLD = "old-secret";
const NEW = "correct horse battery";

/** The changes the server was sent, in order. */
let sent: unknown[];
/** How many other sessions the server ends. */
let others: number;
let security: AccountSecurity;

const server = setupMsw(
  http.put(ENDPOINT, async ({ request }) => {
    sent.push(await request.json());
    security = {
      ...security,
      events: [
        {
          type: "password-changed",
          method: null,
          browser: "firefox",
          os: "linux",
          country: "FR",
          at: "2026-12-27T09:05:00.000Z",
        },
      ],
    };
    return HttpResponse.json({ ended: others });
  }),
  http.get("/api/user/security", () => HttpResponse.json(security))
);

beforeEach(() => {
  sent = [];
  others = 2;
  security = {
    sessions: [],
    events: [],
    waysIn: null,
    passkeysOffered: true,
    twoStep: null,
  };
});

/** Makes the server refuse, without counting it as a change. */
function refuseWith(
  status: number,
  body: Readonly<Record<string, string>> = {},
  headers: Readonly<Record<string, string>> = {}
) {
  server.use(
    http.put(ENDPOINT, () => HttpResponse.json(body, { status, headers }))
  );
}

async function openForm(locale: TestLocale = "en") {
  renderWithProviders(
    <PasswordSection hasPassword email="ada@example.test" />,
    { locale }
  );
  const name = locale === "en" ? "Change my password" : /Changer mon mot/;
  await userEvent.click(screen.getByRole("button", { name }));
}

const current = () => screen.getByLabelText("Current password");
const fresh = () => screen.getByLabelText("New password");

async function fillAndSave(typed = NEW) {
  await userEvent.type(current(), OLD);
  await userEvent.type(fresh(), `${typed}{Enter}`);
}

describe("changing the password", () => {
  it("sends both passwords, ends the other sessions unless told not to, and says what it did", async () => {
    await openForm();
    expect(
      screen.getByRole("checkbox", { name: "Sign out all my other devices" })
    ).toBeChecked();

    await fillAndSave();

    expect(await screen.findByText(/has been changed/)).toHaveTextContent(
      "Your password has been changed. 2 other sessions were signed out. You stay signed in here."
    );
    expect(sent).toEqual([
      { currentPassword: OLD, newPassword: NEW, endOtherSessions: true },
    ]);
    expect(screen.queryByLabelText("New password")).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Password" })).toHaveFocus();
  });

  it("leaves the other sessions when the box is unticked, and says so", async () => {
    others = 0;
    await openForm();
    await userEvent.click(screen.getByRole("checkbox"));
    await fillAndSave();

    expect(
      await screen.findByText(/Your other devices stay signed in/)
    ).toBeVisible();
    expect(sent).toEqual([
      { currentPassword: OLD, newPassword: NEW, endOtherSessions: false },
    ]);
  });

  // I-61 slice 9.
  it("asks for the code of the second step once the server wants it", async () => {
    server.use(
      http.put(
        ENDPOINT,
        () => HttpResponse.json({ reason: "code-required" }, { status: 403 }),
        { once: true }
      )
    );
    await openForm();
    await fillAndSave();

    const code = await screen.findByLabelText(
      "Code from your app, or a recovery code"
    );
    expect(code).toHaveFocus();
    expect(code).toHaveAccessibleDescription(/Also enter the code/);
    await userEvent.type(code, "123456{Enter}");
    await screen.findByText(/has been changed/);
    expect(sent).toEqual([
      {
        currentPassword: OLD,
        newPassword: NEW,
        endOtherSessions: true,
        code: "123456",
      },
    ]);
  });

  it("shows the change in the log below", async () => {
    renderWithProviders(
      <>
        <PasswordSection hasPassword email="ada@example.test" />
        <SecuritySettings />
      </>
    );
    expect(await screen.findByText(/Nothing in the last/)).toBeVisible();
    await userEvent.click(
      screen.getByRole("button", { name: "Change my password" })
    );
    await fillAndSave();

    const log = screen.getByRole("region", { name: "Recent activity" });
    expect(await within(log).findByText("Password changed")).toBeVisible();
  });

  it("speaks French", async () => {
    others = 1;
    await openForm("fr");
    expect(screen.getByText(/clés d’API continuent/)).toBeVisible();
    await userEvent.type(screen.getByLabelText("Mot de passe actuel"), OLD);
    await userEvent.type(
      screen.getByLabelText("Nouveau mot de passe"),
      `${NEW}{Enter}`
    );

    expect(await screen.findByText(/a été changé/)).toHaveTextContent(
      "Votre mot de passe a été changé. 1 autre session a été déconnectée. Vous restez connecté ici."
    );
  });
});

describe("the form", () => {
  it("is told apart by password managers, and can show each password", async () => {
    await openForm();

    expect(current()).toHaveAttribute("autocomplete", "current-password");
    expect(fresh()).toHaveAttribute("autocomplete", "new-password");
    expect(
      document.querySelector("input[autocomplete='username']")
    ).toHaveValue("ada@example.test");
    const [showCurrent] = screen.getAllByRole("button", {
      name: "Show password",
    });
    await userEvent.click(showCurrent);
    expect(current()).toHaveAttribute("type", "text");
    expect(fresh()).toHaveAttribute("type", "password");
  });

  it("says that API keys stay valid, and where to revoke one", async () => {
    await openForm();

    expect(screen.getByText(/Your API keys keep working/)).toBeVisible();
    expect(screen.getByRole("link", { name: "API keys" })).toHaveAttribute(
      "href",
      "/settings/api-keys"
    );
  });

  it("forgets what was typed when it is closed", async () => {
    await openForm();
    await userEvent.type(current(), OLD);
    const toggle = screen.getByRole("button", { name: "Change my password" });
    expect(toggle).toHaveAttribute("aria-expanded", "true");

    await userEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    await userEvent.click(toggle);

    expect(current()).toHaveValue("");
  });

  it("refuses a new password that is too short without asking the server", async () => {
    await openForm();
    await fillAndSave("too short");

    expect(fresh()).toHaveFocus();
    expect(fresh()).toBeInvalid();
    expect(fresh()).toHaveAccessibleDescription(
      /12 to 128 characters\. A few words.+Choose a password of 12 to 128/
    );
    expect(sent).toEqual([]);

    await userEvent.type(fresh(), "x");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  // I-61 requirement 5.3.
  it("ties a leaked password to the new field, until it is typed again", async () => {
    refuseWith(422, { reason: "leaked-password" });
    await openForm();
    await fillAndSave();

    await waitFor(() => expect(fresh()).toHaveFocus());
    expect(fresh()).toBeInvalid();
    expect(fresh()).toHaveAccessibleDescription(
      /on public lists of passwords leaked from other sites/
    );
    expect(current()).toBeValid();
    expect(current()).toHaveValue(OLD);

    await userEvent.type(fresh(), "x");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("ties a wrong current password to its field and keeps the rest", async () => {
    refuseWith(403, { reason: "wrong-password" });
    await openForm();
    await fillAndSave();

    await waitFor(() => expect(current()).toHaveFocus());
    expect(current()).toBeInvalid();
    expect(current()).toHaveAccessibleDescription(
      "This is not your current password."
    );
    expect(fresh()).toBeValid();
    expect(fresh()).toHaveValue(NEW);
  });

  it.each([
    [429, {}, { "Retry-After": "61" }, "Try again in 2 minutes"],
    [429, {}, {}, "Too many attempts. Try again later."],
    [409, { reason: "changed-meanwhile" }, {}, "was not saved. Try again."],
    [401, {}, {}, "no longer signed in"],
    [403, { reason: "sign-in-again" }, {}, "no longer signed in"],
    [500, {}, {}, "did not confirm the change"],
  ])(
    "says what a %i means, and keeps the form",
    async (status, body, headers, text) => {
      refuseWith(status, body, headers);
      await openForm();
      await fillAndSave();

      expect(await screen.findByRole("alert")).toHaveTextContent(text);
      expect(fresh()).toHaveValue(NEW);
    }
  );

  it("does not take a lost answer for a refusal", async () => {
    server.use(http.put(ENDPOINT, () => HttpResponse.error()));
    await openForm();
    await fillAndSave();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "If your current password is refused, the new one is already saved."
    );
  });
});

describe("an account that signs in with Google only", () => {
  it.each([
    ["en", "You sign in with Google, so this account has no password"],
    ["fr", "ce compte n’a pas de mot de passe à changer"],
  ] as const)("is told that it has no password (%s)", (locale, text) => {
    renderWithProviders(
      <PasswordSection hasPassword={false} email="ada@example.test" />,
      { locale }
    );

    expect(screen.getByText(new RegExp(text))).toBeVisible();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});
