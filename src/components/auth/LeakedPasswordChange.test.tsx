/**
 * The page a player with a leaked password is kept on: what it says, the change
 * and the way on (I-61 requirement 5.4).
 *
 * Sociable: the real form, request and catalogues. MSW stands in for the server;
 * `next-auth/react` is mocked, as it would reach Auth.js.
 */
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { setupMsw } from "@/test/msw";
import { renderWithProviders, type TestLocale } from "@/test/render";
import { LeakedPasswordChange } from "./LeakedPasswordChange";

const { getSession, signOut } = vi.hoisted(() => ({
  getSession: vi.fn(),
  signOut: vi.fn(),
}));
vi.mock(import("next-auth/react"), async (importOriginal) => ({
  ...(await importOriginal()),
  getSession,
  signOut,
}));

const ENDPOINT = "/api/user/password";
const server = setupMsw(
  http.put(ENDPOINT, () => HttpResponse.json({ ended: 1 }))
);
const assign = vi.fn();

beforeEach(() => {
  getSession.mockReset().mockResolvedValue(null);
  signOut.mockReset().mockResolvedValue(undefined);
  assign.mockReset();
  vi.stubGlobal("location", { ...window.location, assign });
});
afterEach(() => vi.unstubAllGlobals());

function open(isDue = true, locale: TestLocale = "en") {
  renderWithProviders(
    <LeakedPasswordChange
      email="ada@example.test"
      isDue={isDue}
      callbackUrl="/builder/deck-1"
    />,
    { locale }
  );
}

async function save(newPassword: string) {
  await userEvent.type(screen.getByLabelText("Current password"), "old-secret");
  const fresh = screen.getByLabelText("New password");
  await userEvent.clear(fresh);
  await userEvent.type(fresh, `${newPassword}{Enter}`);
}

it("says why, changes the password, then leads on with a cookie issued again", async () => {
  open();
  expect(screen.getByText("Choose a new password")).toBeVisible();
  expect(
    screen.getByText(/does not mean that anyone got into your account/)
  ).toBeVisible();

  await save("correct horse battery");

  const done = await screen.findByText(/1 other session was signed out/);
  expect(done).toHaveFocus();
  expect(assign).not.toHaveBeenCalled();
  await userEvent.click(screen.getByRole("button", { name: "Continue" }));

  await waitFor(() => expect(assign).toHaveBeenCalledWith("/builder/deck-1"));
  expect(getSession).toHaveBeenCalledBefore(assign);
});

it("keeps the player on the form when the new password leaked too", async () => {
  server.use(
    http.put(ENDPOINT, () =>
      HttpResponse.json({ reason: "leaked-password" }, { status: 422 })
    )
  );
  open();

  await save("known from a leak");

  expect(await screen.findByRole("alert")).toHaveTextContent(
    /Choose one you do not use anywhere else/
  );
  expect(screen.getByLabelText("New password")).toHaveFocus();
});

it("links to no page that is closed until then", () => {
  open();

  expect(screen.getByText(/Your API keys keep working/)).toBeVisible();
  expect(
    screen.queryByRole("link", { name: "API keys" })
  ).not.toBeInTheDocument();
});

it("lets the player sign out instead", async () => {
  open();

  await userEvent.click(screen.getByRole("button", { name: "Sign Out" }));

  await waitFor(() =>
    expect(signOut).toHaveBeenCalledWith({ callbackUrl: "/auth/signin" })
  );
});

it("only leads on, in French, when another device already changed it", async () => {
  open(false, "fr");

  expect(
    screen.getByText(
      "Votre mot de passe a déjà été changé. Vous pouvez continuer."
    )
  ).toBeVisible();
  expect(screen.queryByLabelText("Nouveau mot de passe")).toBeNull();
  await userEvent.click(screen.getByRole("button", { name: "Continuer" }));

  await waitFor(() => expect(assign).toHaveBeenCalledWith("/builder/deck-1"));
});
