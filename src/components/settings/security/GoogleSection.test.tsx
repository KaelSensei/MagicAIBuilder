/**
 * Google in Settings → Security as a player uses it: leaving to link it, what
 * each refusal says, and what the page says when Google sends them back.
 *
 * Sociable: the real page parts, dialogs, requests and catalogues. MSW stands
 * in for the server. The round trip itself is the server's
 * (`api/auth/[...nextauth]/google-link.test.ts`).
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AccountSecurity } from "@/lib/auth/account-security/security-contract";
import type { LinkOutcome } from "@/lib/auth/google-link/link-outcome";
import { setupMsw } from "@/test/msw";
import { renderWithProviders, type TestLocale } from "@/test/render";
import { SecuritySettings } from "./SecuritySettings";

const GOOGLE_PAGE = "https://accounts.google.com/o/oauth2/v2/auth?state=abc";
const HERE = "/settings/security";

/** What the server holds. */
let held: AccountSecurity;
/** What the next requests to link get, in order; Google's page after them. */
let refusals: Response[];
const assign = vi.fn();

setupMsw(
  http.get("/api/user/security", () => HttpResponse.json(held)),
  http.post(
    "/api/user/google/link",
    () => refusals.shift() ?? HttpResponse.json({ url: GOOGLE_PAGE })
  ),
  http.post("/api/user/reauth", () => HttpResponse.json({ success: true }))
);

const answer = (status: number, body: object = {}) =>
  new Response(JSON.stringify(body), { status });

function hold(hasGoogle: boolean) {
  held = {
    sessions: [],
    events: [],
    waysIn: { passkeys: [], hasPassword: true, hasGoogle },
    passkeysOffered: true,
    twoStep: null,
  };
}

beforeEach(() => {
  hold(false);
  refusals = [];
  assign.mockReset();
  window.history.replaceState(null, "", HERE);
  vi.stubGlobal("location", {
    ...window.location,
    assign,
    // Read again at each call: the page takes its own parameter away.
    get search() {
      return new URL(document.URL).search;
    },
    get href() {
      return document.URL;
    },
  });
});
afterEach(() => void vi.unstubAllGlobals());

async function open(locale: TestLocale = "en") {
  renderWithProviders(<SecuritySettings />, { locale });
  await screen.findByRole("region", { name: "Google" });
}

const section = () => within(screen.getByRole("region", { name: "Google" }));
const linkButton = () =>
  section().getByRole("button", { name: "Link a Google account" });

describe("linking Google", () => {
  it("sends the player to Google", async () => {
    await open();

    await userEvent.click(linkButton());

    await waitFor(() => expect(assign).toHaveBeenCalledWith(GOOGLE_PAGE));
    expect(section().getByRole("status")).toHaveTextContent("Opening Google…");
  });

  it("asks for the password when the server wants a proof, then goes", async () => {
    refusals = [answer(403, { reason: "password-required" })];
    await open();
    await userEvent.click(linkButton());
    const question = within(await screen.findByRole("dialog"));
    expect(assign).not.toHaveBeenCalled();

    await userEvent.type(
      question.getByLabelText("Current password"),
      "a password"
    );
    await userEvent.click(question.getByRole("button", { name: "Confirm" }));

    await waitFor(() => expect(assign).toHaveBeenCalledWith(GOOGLE_PAGE));
  });

  it.each([
    [401, /no longer signed in/],
    [429, /Too many requests/],
    [503, /could not be opened/],
  ])("says why it did not leave on a %i", async (status, message) => {
    refusals = [answer(status)];
    await open();

    await userEvent.click(linkButton());

    expect(await section().findByRole("alert")).toHaveTextContent(message);
    expect(assign).not.toHaveBeenCalled();
    expect(linkButton()).toHaveFocus();
  });

  it("goes nowhere but to Google", async () => {
    refusals = [answer(200, { url: "https://example.com/" })];
    await open();

    await userEvent.click(linkButton());

    expect(await section().findByRole("alert")).toBeInTheDocument();
    expect(assign).not.toHaveBeenCalled();
  });

  it("offers no second one once an account is linked", async () => {
    hold(true);
    await open();

    expect(
      section().getByText(/A Google account is linked/)
    ).toBeInTheDocument();
    expect(section().queryByRole("button")).not.toBeInTheDocument();
  });

  it("is there where passkeys are not offered", async () => {
    held = { ...held, passkeysOffered: false };
    await open();

    expect(linkButton()).toBeInTheDocument();
    expect(
      screen.queryByRole("region", { name: "Passkeys" })
    ).not.toBeInTheDocument();
  });
});

describe("back from Google", () => {
  const comeBack = (outcome: string) =>
    window.history.replaceState(null, "", `${HERE}?google=${outcome}&tab=1`);

  it.each<[TestLocale, string]>([
    ["en", "Your Google account is linked. You can now sign in with it."],
    [
      "fr",
      "Votre compte Google est lié. Vous pouvez maintenant vous connecter avec lui.",
    ],
  ])("says once that it is linked (%s)", async (locale, message) => {
    hold(true);
    comeBack("linked");
    await open(locale);

    expect(section().getByRole("status")).toHaveTextContent(message);
    expect(section().getByRole("heading")).toHaveFocus();
    // A reload, or a copied address, does not say it again.
    expect(new URL(document.URL).search).toBe("?tab=1");
  });

  it.each<[LinkOutcome, RegExp]>([
    ["refused", /cannot be linked to your account/],
    ["already-linked", /already linked/],
    ["expired", /took too long/],
    ["cancelled", /stopped/],
    ["failed", /did not work/],
  ])("says why it is not: %s", async (outcome, message) => {
    comeBack(outcome);
    await open();

    expect(section().getByRole("alert")).toHaveTextContent(message);
    expect(section().getByRole("heading")).toHaveFocus();
  });

  it("forgets it when the player tries again", async () => {
    comeBack("cancelled");
    await open();

    await userEvent.click(linkButton());

    await waitFor(() => expect(assign).toHaveBeenCalled());
    expect(section().queryByRole("alert")).not.toBeInTheDocument();
  });

  // Anybody can write a link: it must not make the page say what is not so.
  it.each(["linked", "Call 01 23 45 67 89"])(
    "does not repeat what the server does not confirm: %s",
    async (text) => {
      comeBack(encodeURIComponent(text));
      await open();

      expect(section().queryByRole("alert")).not.toBeInTheDocument();
      expect(section().queryByText(/now sign in|Call/)).not.toBeInTheDocument();
    }
  );
});
