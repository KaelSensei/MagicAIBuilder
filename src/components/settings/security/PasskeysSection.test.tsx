/**
 * Passkeys in Settings → Security as a player uses them: adding, renaming and
 * taking one away, and what each refusal says.
 *
 * Sociable: the real page parts, dialogs, requests and catalogues. MSW stands
 * in for the server with a small list. The browser's own question is replaced,
 * jsdom having none.
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import type {
  ListedPasskey,
  ListedWaysIn,
} from "@/lib/auth/account-security/security-contract";
import { setupMsw } from "@/test/msw";
import { renderWithProviders, type TestLocale } from "@/test/render";
import { SecuritySettings } from "./SecuritySettings";

const { startRegistration, startAuthentication } = vi.hoisted(() => ({
  startRegistration: vi.fn(),
  startAuthentication: vi.fn(),
}));
vi.mock(import("@simplewebauthn/browser"), async (importOriginal) => ({
  ...(await importOriginal()),
  startRegistration,
  startAuthentication,
}));

const LAPTOP: ListedPasskey = {
  id: "laptop",
  name: "Laptop",
  backedUp: false,
  createdAt: "2026-12-20T09:05:00.000Z",
  lastUsedAt: null,
};
const PHONE: ListedPasskey = {
  id: "phone",
  name: "Phone",
  backedUp: true,
  createdAt: "2026-12-21T09:05:00.000Z",
  lastUsedAt: "2026-12-26T18:00:00.000Z",
};
const PROOF_WANTED = { reason: "password-required", passkey: true };

/** What the server holds; null before the migration. */
let waysIn: ListedWaysIn | null;
/** What the page sent, in order. */
let sent: unknown[];
/** Whether the server first wants a proof. */
let wantsProof: boolean;

const refusal = (status: number, body: object = {}) =>
  HttpResponse.json(body, { status });

function hold(change: (passkeys: readonly ListedPasskey[]) => ListedPasskey[]) {
  if (waysIn) waysIn = { ...waysIn, passkeys: change(waysIn.passkeys) };
}

const server = setupMsw(
  http.get("/api/user/security", () =>
    HttpResponse.json({
      sessions: [],
      events: [],
      waysIn,
      passkeysOffered: true,
      twoStep: null,
    })
  ),
  http.post("/api/user/passkeys/options", () =>
    wantsProof
      ? refusal(403, PROOF_WANTED)
      : HttpResponse.json({ options: { challenge: "abc" } })
  ),
  http.post("/api/user/passkeys", async ({ request }) => {
    const body = await request.json();
    sent.push(body);
    hold((passkeys) => [
      ...passkeys,
      { ...LAPTOP, id: "new", name: "New one" },
    ]);
    return HttpResponse.json({ id: "new", name: "New one" }, { status: 201 });
  }),
  http.patch("/api/user/passkeys/:id", async ({ request, params }) => {
    const body = await request.json();
    sent.push(body);
    const name = String(Reflect.get(Object(body), "name"));
    hold((passkeys) =>
      passkeys.map((one) => (one.id === params.id ? { ...one, name } : one))
    );
    return HttpResponse.json({ id: params.id, name });
  }),
  http.delete("/api/user/passkeys/:id", async ({ request, params }) => {
    if (wantsProof) return refusal(403, PROOF_WANTED);
    sent.push(await request.json());
    hold((passkeys) => passkeys.filter(({ id }) => id !== params.id));
    return HttpResponse.json({ ended: 2 });
  }),
  http.post("/api/user/reauth/passkey/options", () =>
    HttpResponse.json({ options: { challenge: "proof" } })
  ),
  http.post("/api/user/reauth/passkey", async ({ request }) => {
    sent.push(await request.json());
    wantsProof = false;
    return HttpResponse.json({ success: true });
  })
);

// The code loads it on demand: the first load of a run is slower than a test waits.
beforeAll(async () => void (await import("@simplewebauthn/browser")));
beforeEach(() => {
  vi.stubGlobal("PublicKeyCredential", class {});
  vi.spyOn(navigator, "userAgent", "get").mockReturnValue(
    "Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Gecko/20100101 Firefox/140.0"
  );
  waysIn = { passkeys: [LAPTOP, PHONE], hasPassword: true, hasGoogle: false };
  sent = [];
  wantsProof = false;
  startRegistration.mockReset().mockResolvedValue({ id: "made" });
  startAuthentication.mockReset().mockResolvedValue({ id: "signed" });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function open(locale: TestLocale = "en") {
  renderWithProviders(<SecuritySettings />, { locale });
  await waitFor(() =>
    expect(screen.queryByText(/^(Loading|Chargement)/)).not.toBeInTheDocument()
  );
}

const section = () => screen.getByRole("region", { name: "Passkeys" });
const rows = () => within(section()).queryAllByRole("listitem");
const press = (name: string) =>
  userEvent.click(screen.getByRole("button", { name }));
const answerDialog = (name: string) =>
  userEvent.click(
    within(screen.getByRole("dialog")).getByRole("button", { name })
  );

/** An error as the browser throws it. */
function browserError(name: string): Error {
  return Object.assign(new Error(name), { name });
}

describe("the list of passkeys", () => {
  it("says of each when it came, when it was used and where it lives", async () => {
    await open();

    const [laptop, phone] = rows();
    expect(laptop).toHaveTextContent(
      "Laptopadded on Dec 20, 2026, 9:05 AM · never used to sign in · on one device only"
    );
    expect(phone).toHaveTextContent(
      "last used on Dec 26, 2026, 6:00 PM · synced between your devices"
    );
  });

  it("speaks French", async () => {
    await open("fr");
    expect(
      screen.getByRole("region", { name: "Clés d’accès" })
    ).toHaveTextContent("jamais utilisée pour se connecter");
  });

  it("is not there where the site does not offer passkeys", async () => {
    waysIn = null;
    await open();
    expect(screen.queryByText("Passkeys")).not.toBeInTheDocument();
  });

  it("warns an account that only Google opens, until it has a passkey", async () => {
    waysIn = { passkeys: [], hasPassword: false, hasGoogle: true };
    await open();
    expect(screen.getByText(/Google is the only way/)).toBeVisible();

    await press("Add a passkey");

    await waitFor(() => expect(rows()).toHaveLength(1));
    expect(screen.queryByText(/Google is the only/)).not.toBeInTheDocument();
  });

  it("can be read and shortened, not added to, in a browser without passkeys", async () => {
    vi.stubGlobal("PublicKeyCredential", undefined);
    await open();

    expect(
      screen.queryByRole("button", { name: "Add a passkey" })
    ).not.toBeInTheDocument();
    expect(screen.getByText(/cannot add a passkey/)).toBeVisible();
    await press("Remove Phone");
    await answerDialog("Remove");
    await waitFor(() => expect(rows()).toHaveLength(1));
  });
});

describe("adding a passkey", () => {
  it("sends what the browser made, under the name of this device", async () => {
    await open();
    await press("Add a passkey");

    await waitFor(() => expect(rows()).toHaveLength(3));
    expect(startRegistration).toHaveBeenCalledWith({
      optionsJSON: { challenge: "abc" },
    });
    expect(sent).toEqual([
      { answer: { id: "made" }, name: "Firefox on Linux" },
    ]);
    expect(within(section()).getByRole("status")).toHaveTextContent(
      "is ready. You can sign in with it."
    );
  });

  it("takes a passkey as the proof, then goes on by itself", async () => {
    wantsProof = true;
    await open();
    await press("Add a passkey");
    await screen.findByRole("dialog", { name: "Confirm that it is you" });

    await answerDialog("Use a passkey instead");

    await waitFor(() => expect(rows()).toHaveLength(3));
    expect(sent[0]).toEqual({ answer: { id: "signed" } });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("keeps the question open when no passkey is given", async () => {
    wantsProof = true;
    startAuthentication.mockRejectedValue(browserError("NotAllowedError"));
    await open();
    await press("Add a passkey");
    await screen.findByRole("dialog");

    await answerDialog("Use a passkey instead");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "No passkey was given."
    );
    expect(screen.getByLabelText("Current password")).toBeVisible();
    expect(sent).toEqual([]);
  });

  it("says nothing when the player closes the browser's question", async () => {
    startRegistration.mockRejectedValue(browserError("NotAllowedError"));
    await open();
    const add = screen.getByRole("button", { name: "Add a passkey" });
    await userEvent.click(add);

    await waitFor(() => expect(add).toHaveAttribute("aria-disabled", "false"));
    expect(startRegistration).toHaveBeenCalledOnce();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(sent).toEqual([]);
  });

  it.each([
    ["InvalidStateError", "already has a passkey"],
    ["SecurityError", "did not confirm the change"],
  ])("says what a browser's %s means", async (name, text) => {
    startRegistration.mockRejectedValue(browserError(name));
    await open();
    await press("Add a passkey");
    expect(await screen.findByRole("alert")).toHaveTextContent(text);
  });

  it.each([
    [409, { reason: "too-many" }, "all the passkeys it can hold"],
    [429, {}, "Too many requests"],
    [401, {}, "no longer signed in"],
    [503, {}, "did not confirm the change"],
  ])("says what a %i means", async (status, body, text) => {
    server.use(
      http.post("/api/user/passkeys/options", () => refusal(status, body))
    );
    await open();
    await press("Add a passkey");

    expect(await screen.findByRole("alert")).toHaveTextContent(text);
    expect(startRegistration).not.toHaveBeenCalled();
  });
});

describe("renaming a passkey", () => {
  it("starts from its name, and keeps the new one without its spaces", async () => {
    await open();
    await press("Rename Laptop");
    const field = screen.getByLabelText("Name of the passkey");
    expect(field).toHaveValue("Laptop");
    await userEvent.clear(field);
    expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
    await userEvent.type(field, " Desk {Enter}");

    await waitFor(() => expect(rows()[0]).toHaveTextContent("Desk"));
    expect(sent).toEqual([{ name: "Desk" }]);
  });
});

describe("removing a passkey", () => {
  it("offers to end the other sessions, says how many did, and keeps the keyboard", async () => {
    await open();
    await press("Remove Phone");
    expect(
      screen.getByRole("checkbox", { name: "Sign out all my other devices" })
    ).toBeChecked();
    await answerDialog("Remove");

    await waitFor(() => expect(rows()).toHaveLength(1));
    expect(sent).toEqual([{ endOtherSessions: true }]);
    expect(within(section()).getByRole("status")).toHaveTextContent(
      "“Phone” no longer opens your account. 2 other sessions were signed out."
    );
    expect(screen.getByRole("heading", { name: "Passkeys" })).toHaveFocus();
  });

  it("leaves the other sessions when the player unticks it", async () => {
    await open();
    await press("Remove Phone");
    await userEvent.click(screen.getByRole("checkbox"));
    await answerDialog("Remove");

    await waitFor(() => expect(sent).toEqual([{ endOtherSessions: false }]));
    expect(within(section()).getByRole("status")).toHaveTextContent(
      "Your other devices stay signed in."
    );
  });

  // I-61 requirement 7.5.
  it("does not ask to remove the only way in: it says why it stays", async () => {
    waysIn = { passkeys: [LAPTOP], hasPassword: false, hasGoogle: false };
    await open();
    await press("Remove Laptop");

    expect(screen.getByRole("alert")).toHaveTextContent(
      "the only way into your account"
    );
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it.each([
    [409, { reason: "last-way-in" }, "the only way into your account"],
    [404, {}, "no longer in your account"],
  ])("says what the server's %i means", async (status, body, text) => {
    server.use(
      http.delete("/api/user/passkeys/:id", () => refusal(status, body))
    );
    await open();
    await press("Remove Laptop");
    await answerDialog("Remove");

    expect(await screen.findByRole("alert")).toHaveTextContent(text);
    expect(rows()).toHaveLength(2);
  });
});
