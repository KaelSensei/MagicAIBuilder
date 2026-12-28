/**
 * "Delete my account" on Settings → Account (I-38 slice 5): what the player is
 * told before, the check that the account is theirs, and what each answer of
 * the server shows.
 *
 * Sociable: the real section, dialog, request and catalogues. MSW stands in for
 * `/api/user/profile`, and only the browser's location and Auth.js's `signIn`
 * are replaced.
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { delay, http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { OwnershipProof } from "@/lib/account-deletion/delete-account";
import { setupMsw } from "@/test/msw";
import { renderWithProviders, type TestLocale } from "@/test/render";
import { AccountDeletionSection } from "./AccountDeletionSection";

const { signIn } = vi.hoisted(() => ({ signIn: vi.fn() }));
vi.mock(import("next-auth/react"), async (importOriginal) => ({
  ...(await importOriginal()),
  signIn,
}));

const ENDPOINT = "/api/user/profile";
const SAVED_GAME = "magic-ai-builder:saved-playtest:ada:deck-1";

/** The bodies the server received, in order. */
let sent: unknown[];
/** Whether the profile still answers, for the check after a failure. */
let profile: () => Response;

const server = setupMsw(
  http.get(ENDPOINT, () => profile()),
  http.delete(ENDPOINT, async ({ request }) => {
    sent.push(await request.json());
    return HttpResponse.json({ success: true });
  })
);

/** Makes the deletion answer this instead. */
function refuse(answer: () => Response): void {
  server.use(http.delete(ENDPOINT, answer));
}

/** Where the player is; a full page load assigns `href`. */
const HERE = "http://localhost:3000/settings/account";
const location = { href: HERE, pathname: "/settings/account" };

beforeEach(() => {
  sent = [];
  profile = () => HttpResponse.json({ id: "ada" });
  location.href = HERE;
  signIn.mockReset().mockResolvedValue(undefined);
  window.localStorage.setItem(SAVED_GAME, "{}");
  vi.stubGlobal("location", location);
});
afterEach(() => {
  vi.unstubAllGlobals();
  window.localStorage.clear();
});

function show(proof: OwnershipProof, locale: TestLocale = "en") {
  renderWithProviders(
    <AccountDeletionSection
      accountId="ada"
      email="ada@test.com"
      proof={proof}
    />,
    { locale }
  );
}

const opener = () => screen.getByRole("button", { name: "Delete my account" });

/** Opens the dialog and types the password. @returns the dialog */
async function askWithPassword(password = "secret"): Promise<HTMLElement> {
  await userEvent.click(opener());
  const dialog = screen.getByRole("dialog", {
    name: "Delete your account for good?",
  });
  const field = within(dialog).getByLabelText("Current password");
  if (password !== "") await userEvent.type(field, password);
  return dialog;
}

const confirmIn = (dialog: HTMLElement) =>
  userEvent.click(
    within(dialog).getByRole("button", { name: "Delete my account" })
  );

describe("before the deletion", () => {
  it("says what goes, what stays, and links to the download", () => {
    show("password");

    const [goes, stays] = screen.getAllByRole("list");
    expect(goes).toHaveTextContent("your decks");
    expect(goes).toHaveTextContent("API keys");
    expect(stays).toHaveTextContent("replies other players wrote");
    expect(stays).toHaveTextContent("without your name");
    expect(
      screen.getByRole("link", { name: "Download your data" })
    ).toHaveAttribute("href", "#account-data-download");
  });

  it("says it in French", () => {
    show("password", "fr");

    expect(
      screen.getByRole("heading", { name: "Supprimer mon compte" })
    ).toBeVisible();
    expect(screen.getByText("Ce qui reste")).toBeVisible();
  });

  it("deletes nothing on the first press, nor without the password", async () => {
    show("password");
    const dialog = await askWithPassword("");

    expect(
      within(dialog).getByRole("button", { name: "Delete my account" })
    ).toBeDisabled();
    expect(sent).toEqual([]);
  });

  it("deletes nothing on Cancel, and gives the focus back", async () => {
    show("password");
    const dialog = await askWithPassword();

    await userEvent.click(
      within(dialog).getByRole("button", { name: "Cancel" })
    );

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await waitFor(() => expect(opener()).toHaveFocus());
    expect(sent).toEqual([]);
  });
});

describe("the deletion", () => {
  it("sends the password, forgets the account here and opens the page that says so", async () => {
    show("password", "en");
    const dialog = await askWithPassword("secret");
    await confirmIn(dialog);

    await waitFor(() => expect(location.href).toBe("/account-deleted"));
    expect(sent).toEqual([{ password: "secret" }]);
    expect(window.localStorage.getItem(SAVED_GAME)).toBeNull();
    // Nothing left to press while the next page loads.
    expect(
      within(dialog).getByRole("button", { name: "Deleting…" })
    ).toHaveAttribute("aria-disabled", "true");
  });

  // I-61 slice 9.
  it("asks for the code of the second step once the server wants it", async () => {
    server.use(
      http.delete(
        ENDPOINT,
        () => HttpResponse.json({ reason: "code-required" }, { status: 403 }),
        { once: true }
      )
    );
    show("password");
    const dialog = await askWithPassword();
    await confirmIn(dialog);

    const code = await within(dialog).findByLabelText(
      "Code from your app, or a recovery code"
    );
    expect(code).toHaveFocus();
    expect(code).toHaveAccessibleDescription(/Your account still exists/);
    await userEvent.type(code, "123456");
    await confirmIn(dialog);
    await waitFor(() =>
      expect(sent).toEqual([{ password: "secret", code: "123456" }])
    );
  });

  it("asks a player who just signed in with Google for a confirmation only", async () => {
    show("signed-in-recently");
    await userEvent.click(opener());
    const dialog = screen.getByRole("dialog");

    expect(
      within(dialog).queryByLabelText("Current password")
    ).not.toBeInTheDocument();
    await confirmIn(dialog);

    await waitFor(() => expect(location.href).toBe("/account-deleted"));
    expect(sent).toEqual([{}]);
  });

  it("is sent once, however often it is pressed", async () => {
    server.use(
      http.delete(ENDPOINT, async ({ request }) => {
        sent.push(await request.json());
        await delay(50);
        return HttpResponse.json({ success: true });
      })
    );
    show("password");
    const dialog = await askWithPassword();
    await confirmIn(dialog);
    await userEvent.click(
      within(dialog).getByRole("button", { name: "Deleting…" })
    );

    await waitFor(() => expect(location.href).toBe("/account-deleted"));
    expect(sent).toHaveLength(1);
  });
});

describe("a deletion that did not happen", () => {
  const refusal = (reason: string) => () =>
    HttpResponse.json({ error: "No", reason }, { status: 403 });
  const failed = () => HttpResponse.json({ error: "No" }, { status: 500 });
  const tooMany = (headers: Record<string, string>) => () =>
    HttpResponse.json({ error: "No" }, { status: 429, headers });
  const guest = () => HttpResponse.json({ error: "No" }, { status: 401 });

  it.each<[string, () => Response, () => Response, RegExp]>([
    [
      "a wrong password",
      refusal("wrong-password"),
      guest,
      /not your current password\. Your account still exists/,
    ],
    [
      "too many attempts",
      tooMany({ "Retry-After": "61" }),
      guest,
      /in 2 minutes\. Your account still exists/,
    ],
    [
      "too many attempts, without a delay",
      tooMany({}),
      guest,
      /later\. Your account still exists/,
    ],
    [
      "a refusal it does not know",
      refusal("other"),
      guest,
      /deletion failed\. Your account still exists/,
    ],
    [
      "a server error, the account being there",
      failed,
      () => HttpResponse.json({}),
      /deletion failed\. Your account still exists/,
    ],
    [
      "a server error, the account not answering",
      failed,
      guest,
      /cannot say whether your account still exists\. Sign in again/,
    ],
    ["no session any more", guest, guest, /no longer signed in/],
    [
      "no answer at all",
      () => HttpResponse.error(),
      () => HttpResponse.error(),
      /did not answer/,
    ],
  ])(
    "tells %s, and keeps the dialog open",
    async (_name, answer, check, text) => {
      refuse(answer);
      profile = check;
      show("password");
      const dialog = await askWithPassword();
      await confirmIn(dialog);

      expect(await within(dialog).findByRole("alert")).toHaveTextContent(text);
      expect(within(dialog).getByLabelText("Current password")).toHaveValue(
        "secret"
      );
      expect(location.href).toBe(HERE);
      expect(window.localStorage.getItem(SAVED_GAME)).not.toBeNull();
    }
  );

  it("ties a wrong password to its field", async () => {
    refuse(refusal("wrong-password"));
    show("password");
    const dialog = await askWithPassword();
    await confirmIn(dialog);

    const field = within(dialog).getByLabelText("Current password");
    await waitFor(() => expect(field).toBeInvalid());
    expect(field).toHaveAccessibleDescription(/still exists/);
  });

  it("offers a new Google sign-in when the last one expired meanwhile", async () => {
    refuse(refusal("sign-in-again"));
    show("signed-in-recently");
    await userEvent.click(opener());
    await confirmIn(screen.getByRole("dialog"));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /more than 10 minutes ago/
    );
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));

    expect(
      screen.getByRole("button", { name: "Continue with Google" })
    ).toBeVisible();
    await waitFor(() =>
      expect(
        screen.getByRole("heading", { name: "Delete my account" })
      ).toHaveFocus()
    );
  });
});

describe("an account whose Google sign-in is not recent", () => {
  it("names the address, and comes back to this page after the sign-in", async () => {
    show("sign-in-again");

    expect(screen.getByText(/ada@test\.com/)).toBeVisible();
    expect(
      screen.queryByRole("button", { name: "Delete my account" })
    ).not.toBeInTheDocument();
    await userEvent.click(
      screen.getByRole("button", { name: "Continue with Google" })
    );

    await waitFor(() =>
      expect(signIn).toHaveBeenCalledWith("google", {
        callbackUrl: "/settings/account",
      })
    );
  });

  it("says when the sign-in cannot start", async () => {
    signIn.mockRejectedValue(new Error("offline"));
    show("sign-in-again");
    await userEvent.click(
      screen.getByRole("button", { name: "Continue with Google" })
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Your account still exists"
    );
  });
});
