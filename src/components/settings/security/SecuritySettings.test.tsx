/**
 * Settings → Security as a player uses it: what each session and event says,
 * and what ending sessions asks, sends and tells.
 *
 * Sociable: the real sections, dialogs, requests and catalogues. MSW stands in
 * for the server with a small list, so an ended session leaves the next answer.
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import type {
  AccountSecurity,
  ListedEvent,
  ListedSession,
} from "@/lib/auth/account-security/security-contract";
import { setupMsw } from "@/test/msw";
import { renderWithProviders, type TestLocale } from "@/test/render";
import { SecuritySettings } from "./SecuritySettings";

const OTHERS = "/api/user/sessions/revoke-others";

function aSession(overrides: Partial<ListedSession>): ListedSession {
  return {
    id: "row",
    isCurrent: false,
    method: "password",
    browser: "firefox",
    os: "windows",
    country: "FR",
    createdAt: "2026-12-20T09:05:00.000Z",
    lastSeenAt: "2026-12-26T18:00:00.000Z",
    ...overrides,
  };
}

function aSignIn(minute: number): ListedEvent {
  return {
    type: "sign-in",
    method: "google",
    browser: "safari",
    os: "ios",
    country: null,
    at: new Date(Date.UTC(2026, 11, 20, 9, minute)).toISOString(),
  };
}

const LAPTOP = aSession({ id: "laptop", isCurrent: true });
const PHONE = aSession({
  id: "phone",
  method: null,
  browser: "other",
  os: null,
  country: null,
});
const TABLET = aSession({ id: "tablet", method: "google", os: "android" });

/** What the server holds. */
let held: AccountSecurity;
/** The changes the page asked for, in order. */
let asked: string[];
/** Whether the server first wants the password. */
let wantsProof: boolean;

function end(id: string | undefined) {
  asked.push(id ?? "others");
  if (wantsProof) {
    return HttpResponse.json({ reason: "password-required" }, { status: 403 });
  }
  const before = held.sessions ?? [];
  const after = before.filter(
    (session) => session.isCurrent || (id !== undefined && session.id !== id)
  );
  held = { ...held, sessions: after };
  const ended = before.length - after.length;
  return ended === 0 && id !== undefined
    ? HttpResponse.json({ error: "Session not found" }, { status: 404 })
    : HttpResponse.json({ ended });
}

const server = setupMsw(
  http.get("/api/user/security", () => HttpResponse.json(held)),
  http.post(OTHERS, () => end(undefined)),
  http.delete("/api/user/sessions/:id", ({ params }) => end(String(params.id))),
  http.post("/api/user/reauth", () => {
    wantsProof = false;
    return HttpResponse.json({ success: true });
  })
);

beforeEach(() => {
  held = {
    sessions: [LAPTOP, PHONE, TABLET],
    events: [],
    waysIn: null,
    passkeysOffered: true,
    twoStep: null,
  };
  asked = [];
  wantsProof = false;
});

async function open(locale: TestLocale = "en") {
  renderWithProviders(<SecuritySettings />, { locale });
  await waitFor(() =>
    expect(screen.queryByText(/^(Loading|Chargement)/)).not.toBeInTheDocument()
  );
}

const rows = (heading: string) =>
  within(screen.getByRole("region", { name: heading })).queryAllByRole(
    "listitem"
  );
const sessionRows = () => rows("Where you are signed in");
const press = (name: string) =>
  userEvent.click(screen.getByRole("button", { name }));

/** Opens "Sign out everywhere else" and confirms it. */
async function confirmOthers() {
  await press("Sign out everywhere else");
  await userEvent.click(
    within(
      screen.getByRole("dialog", { name: "Sign out everywhere else?" })
    ).getByRole("button", { name: "Sign out everywhere else" })
  );
}

describe("the list of sessions", () => {
  it("marks this device, and says what is unknown", async () => {
    await open();

    const [laptop, phone, tablet] = sessionRows();
    expect(laptop).toHaveTextContent(
      "Firefox on WindowsThis deviceFrance · signed in with a password on Dec 20, 2026, 9:05 AM · in use now"
    );
    expect(within(laptop).queryByRole("button")).not.toBeInTheDocument();
    expect(phone).toHaveTextContent(
      "Unknown browser on unknown systemUnknown country · signed in before Dec 20, 2026, 9:05 AM · last used Dec 26, 2026, 6:00 PM"
    );
    expect(tablet).toHaveTextContent("Firefox on Android");
    expect(tablet).toHaveTextContent("signed in with Google");
  });

  it("speaks French, dates and countries included", async () => {
    await open("fr");

    const [laptop] = rows("Où vous êtes connecté");
    expect(laptop).toHaveTextContent("Firefox sur Windows");
    expect(laptop).toHaveTextContent("20 déc. 2026");
    expect(laptop).toHaveTextContent("Cet appareil");
  });

  it("offers nothing to end when there is no other session", async () => {
    held = { ...held, sessions: [LAPTOP] };
    await open();

    expect(
      screen.getByText("You are not signed in anywhere else.")
    ).toBeVisible();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("says so while the site does not keep sessions or events yet", async () => {
    held = { ...held, sessions: null, events: null };
    await open();

    expect(screen.getByText(/list of your sessions is not/)).toBeVisible();
    expect(screen.getByText(/is not recorded yet/)).toBeVisible();
    expect(screen.queryByText(/anywhere else/)).not.toBeInTheDocument();
  });

  it("offers another try when it cannot be read", async () => {
    server.use(
      http.get(
        "/api/user/security",
        () => new HttpResponse(null, { status: 500 }),
        { once: true }
      )
    );
    await open();
    expect(screen.getByRole("alert")).toHaveTextContent("could not be loaded");

    await press("Retry");

    await waitFor(() => expect(sessionRows()).toHaveLength(3));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("sends a browser whose own session has ended to sign in", async () => {
    server.use(
      http.get(
        "/api/user/security",
        () => new HttpResponse(null, { status: 401 })
      )
    );
    await open();

    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute(
      "href",
      "/auth/signin"
    );
  });
});

describe("ending one session", () => {
  it("takes it off the list, says so and keeps the keyboard in the section", async () => {
    await open();
    const button = screen.getByRole("button", {
      name: "Sign out Firefox on Android",
    });
    expect(button).toHaveAccessibleDescription(/signed in with Google/);
    await userEvent.click(button);

    await waitFor(() => expect(sessionRows()).toHaveLength(2));
    expect(asked).toEqual(["tablet"]);
    expect(screen.getByRole("status")).toHaveTextContent(
      "Firefox on Android is signed out."
    );
    expect(
      screen.getByRole("heading", { name: "Where you are signed in" })
    ).toHaveFocus();
  });

  it("says that a session was already over, and reads the list again", async () => {
    await open();
    held = { ...held, sessions: [LAPTOP, PHONE] };
    await press("Sign out Firefox on Android");

    await waitFor(() => expect(sessionRows()).toHaveLength(2));
    expect(screen.getByRole("status")).toHaveTextContent("already over");
  });

  it.each([
    [500, "did not confirm it"],
    [401, "no longer signed in"],
  ])("says what a %i means, and keeps the list", async (status, text) => {
    server.use(
      http.delete(
        "/api/user/sessions/:id",
        () => new HttpResponse(null, { status })
      )
    );
    await open();
    await press("Sign out Firefox on Android");

    expect(await screen.findByRole("alert")).toHaveTextContent(text);
    expect(sessionRows()).toHaveLength(3);
  });
});

describe("signing out everywhere else", () => {
  it("asks first, and does nothing when the player gives up", async () => {
    await open();
    await press("Sign out everywhere else");
    const question = screen.getByRole("dialog");
    expect(question).toHaveTextContent("The 2 other devices will have to");

    await userEvent.click(
      within(question).getByRole("button", { name: "Cancel" })
    );

    expect(asked).toEqual([]);
    expect(sessionRows()).toHaveLength(3);
  });

  it("says how many ended, and keeps this device", async () => {
    await open();
    await confirmOthers();

    await waitFor(() => expect(sessionRows()).toHaveLength(1));
    expect(screen.getByRole("status")).toHaveTextContent(
      "2 sessions were signed out. You stay signed in here."
    );
  });

  it("asks for the password when the last proof is old, then goes on by itself", async () => {
    wantsProof = true;
    await open();
    await confirmOthers();

    const question = await screen.findByRole("dialog", {
      name: "Confirm that it is you",
    });
    await userEvent.type(
      within(question).getByLabelText("Current password"),
      "secret{Enter}"
    );

    await waitFor(() => expect(sessionRows()).toHaveLength(1));
    expect(asked).toEqual(["others", "others"]);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});

describe("the log", () => {
  it("says what happened, when and where", async () => {
    held = {
      ...held,
      sessions: [LAPTOP],
      events: [{ ...aSignIn(5), type: "session-ended", method: null }],
    };
    await open();

    const [line] = rows("Recent activity");
    expect(line).toHaveTextContent(
      "Session signed out from this pageDec 20, 2026, 9:05 AM · Safari on iOS · Unknown country"
    );
  });

  it("shows ten lines, then all of them, and says when some are left out", async () => {
    held = {
      ...held,
      sessions: [LAPTOP],
      events: Array.from({ length: 100 }, (_, index) => aSignIn(index)),
    };
    await open();
    expect(rows("Recent activity")).toHaveLength(10);

    await press("Show all 100 lines");

    expect(rows("Recent activity")).toHaveLength(100);
    expect(screen.getByText(/Only the latest 100 lines/)).toBeVisible();
  });

  it("says when there is nothing", async () => {
    await open();
    expect(screen.getByText("Nothing in the last 90 days.")).toBeVisible();
  });
});
