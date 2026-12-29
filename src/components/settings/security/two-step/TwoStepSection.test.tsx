/**
 * Two-step sign-in in Settings → Security as a player uses it: turning it on,
 * keeping the recovery codes, replacing them and turning it off.
 *
 * Sociable: the real page parts, dialogs, requests and catalogues. MSW stands
 * in for the server, which remembers what it was sent. The browser's own
 * question for a passkey is replaced, jsdom having none.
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
import type { ListedTwoStep } from "@/lib/auth/account-security/security-contract";
import { qrCode } from "@/lib/qr/qr-code";
import { setupMsw } from "@/test/msw";
import { renderWithProviders, type TestLocale } from "@/test/render";
import { SecuritySettings } from "@/components/settings/security/SecuritySettings";

const { startAuthentication } = vi.hoisted(() => ({
  startAuthentication: vi.fn(),
}));
vi.mock(import("@simplewebauthn/browser"), async (importOriginal) => ({
  ...(await importOriginal()),
  startAuthentication,
}));

const KEY = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const CODES = Array.from({ length: 10 }, (_, i) => `CODE-${i}`);
const NEW_CODES = CODES.map((code) => `NEW-${code}`);

/** What the server holds; null before the migration. */
let twoStep: ListedTwoStep | null;
let passkeys: readonly object[];
/** The bodies the server was sent, in order. */
let sent: unknown[];
/** Answers given once, before the usual one. */
let first: Response[];

const refusal = (status: number, body: object = {}) =>
  HttpResponse.json(body, { status });

setupMsw(
  http.get("/api/user/security", () =>
    HttpResponse.json({
      sessions: [],
      events: [],
      waysIn: { passkeys, hasPassword: true, hasGoogle: false },
      passkeysOffered: true,
      twoStep,
    })
  ),
  http.post("/api/user/two-step", () => {
    const answer = first.shift();
    return answer ?? HttpResponse.json({ key: KEY, qr: qrCode("otpauth") });
  }),
  http.post("/api/user/two-step/confirm", async ({ request }) => {
    sent.push(await request.json());
    const answer = first.shift();
    if (answer) return answer;
    twoStep = { isOn: true, isOffered: true, recoveryCodesLeft: 10 };
    return HttpResponse.json({ recoveryCodes: CODES, ended: 2 });
  }),
  http.delete("/api/user/two-step", async ({ request }) => {
    sent.push(await request.json());
    const answer = first.shift();
    if (answer) return answer;
    twoStep = { isOn: false, isOffered: true, recoveryCodesLeft: 0 };
    return HttpResponse.json({ ended: 1 });
  }),
  http.post("/api/user/recovery-codes", () => {
    const answer = first.shift();
    return answer ?? HttpResponse.json({ recoveryCodes: NEW_CODES });
  }),
  http.post("/api/user/reauth", async ({ request }) => {
    sent.push(await request.json());
    return first.shift() ?? HttpResponse.json({ success: true });
  }),
  http.post("/api/user/reauth/passkey/options", () =>
    HttpResponse.json({ options: { challenge: "proof" } })
  )
);

// The code loads it on demand: the first load of a run is slower than a test waits.
beforeAll(async () => void (await import("@simplewebauthn/browser")));
beforeEach(() => {
  vi.stubGlobal("PublicKeyCredential", class {});
  twoStep = { isOn: false, isOffered: true, recoveryCodesLeft: 0 };
  passkeys = [];
  sent = [];
  first = [];
  startAuthentication.mockReset().mockResolvedValue({ id: "signed" });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

/** Watches the file the browser is asked to save. @returns its name and text, once saved */
function watchDownload() {
  const createObjectURL = vi.fn<(blob: Blob) => string>(() => "blob:codes");
  Object.defineProperty(URL, "createObjectURL", {
    configurable: true,
    value: createObjectURL,
  });
  Object.defineProperty(URL, "revokeObjectURL", {
    configurable: true,
    value: vi.fn(),
  });
  let name = "";
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
    this: HTMLAnchorElement
  ) {
    name = this.download;
  });
  return async () => {
    const blob = createObjectURL.mock.calls[0]?.[0];
    if (blob === undefined) throw new Error("No file was saved");
    const text = await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.readAsText(blob);
    });
    return { name, text };
  };
}

async function open(locale: TestLocale = "en") {
  renderWithProviders(<SecuritySettings />, { locale, session: null });
  await waitFor(() =>
    expect(screen.queryByText(/^(Loading|Chargement)/)).not.toBeInTheDocument()
  );
}

const section = () =>
  within(screen.getByRole("region", { name: "Two-step sign-in" }));
const press = async (name: string) =>
  userEvent.click(await section().findByRole("button", { name }));
const dialog = () => within(screen.getByRole("dialog"));

/** Opens the panel that adds an app, and types a code in it. */
async function setUp(code = "123456") {
  await open();
  await press("Turn on two-step sign-in");
  await userEvent.type(
    await section().findByLabelText("6-digit code from your app"),
    code
  );
}

const isOn = (over: Partial<ListedTwoStep> = {}) => {
  twoStep = { isOn: true, isOffered: true, recoveryCodesLeft: 8, ...over };
};

/** Opens the question that turns it off, and types a code in it. */
async function askOff(code = "123456") {
  await open();
  await press("Turn off");
  await userEvent.type(
    dialog().getByLabelText("Code from your app, or a recovery code"),
    code
  );
}
const confirmOff = () =>
  userEvent.click(dialog().getByRole("button", { name: "Turn off" }));

describe("where two-step sign-in is not offered", () => {
  it.each([
    ["before its tables", null],
    ["without the server's key", { isOffered: false }],
  ])("shows nothing %s", async (_when, over) => {
    twoStep = over && { isOn: false, recoveryCodesLeft: 0, ...over };
    await open();
    expect(screen.queryByText("Two-step sign-in")).not.toBeInTheDocument();
  });

  it("says plainly what to do when it is on and the key is gone", async () => {
    isOn({ isOffered: false });
    await open();
    expect(
      section().getByText(/then takes a recovery code. A passkey still works/)
    ).toBeVisible();
    expect(section().getByRole("button", { name: "Turn off" })).toBeVisible();
  });
});

describe("turning it on", () => {
  it("draws the key on the page, gives it as text and warns of what a loss means", async () => {
    await open();
    await press("Turn on two-step sign-in");

    expect(
      await section().findByRole("heading", { name: "Add your app" })
    ).toHaveFocus();
    expect(section().getByText("ABCD EFGH IJKL MNOP QRST UVWX YZ23 4567"));
    expect(section().getByText(/nobody can open your account again/));
    // The key is in no address: nothing else is asked to draw it.
    const { innerHTML } = document.body;
    expect(innerHTML).not.toContain("otpauth:");
    expect(document.querySelectorAll("img")).toHaveLength(0);
  });

  it("gives ten codes, says how many sessions ended, and asks to keep them", async () => {
    const saved = watchDownload();
    await setUp();
    expect(
      section().getByRole("checkbox", { name: "Sign out all my other devices" })
    ).toBeChecked();
    await press("Turn on");

    const codes = await section().findByRole("list", {
      name: "Recovery codes",
    });
    expect(within(codes).getAllByRole("listitem")).toHaveLength(10);
    expect(
      section().getByRole("heading", { name: "Your recovery codes" })
    ).toHaveFocus();
    expect(section().getByRole("status")).toHaveTextContent(
      "Two-step sign-in is on. 2 other sessions were signed out. You stay signed in here."
    );
    expect(sent).toEqual([{ code: "123456", endOtherSessions: true }]);

    await press("Download as text");
    const { name, text } = await saved();
    expect(name).toBe("magicaibuilder-recovery-codes.txt");
    for (const code of CODES) expect(text).toContain(`${code}\n`);

    await press("I have saved my codes");
    expect(screen.queryByText("CODE-0")).not.toBeInTheDocument();
    expect(
      section().getByText("You have 10 recovery codes left.")
    ).toBeVisible();
    expect(
      section().getByRole("heading", { name: "Two-step sign-in" })
    ).toHaveFocus();
  });

  it("keeps the panel and the keyboard after a wrong code", async () => {
    await setUp("000000");
    first = [refusal(422, { reason: "wrong-code" })];
    await press("Turn on");

    expect(await section().findByRole("alert")).toHaveTextContent(
      "This code is not right"
    );
    const field = section().getByLabelText("6-digit code from your app");
    expect(field).toHaveFocus();
    expect(field).toHaveValue("000000");
  });

  it("asks who is there first, with the code of the second step when it is on elsewhere", async () => {
    first = [
      refusal(403, { reason: "password-required" }),
      refusal(403, { reason: "code-required" }),
    ];
    await open();
    await press("Turn on two-step sign-in");
    await userEvent.type(
      await screen.findByLabelText("Current password"),
      "secret"
    );
    await userEvent.click(dialog().getByRole("button", { name: "Confirm" }));

    const code = await screen.findByLabelText(
      "Code from your app, or a recovery code"
    );
    expect(code).toHaveFocus();
    expect(code).toHaveAccessibleDescription(/Two-step sign-in is on/);
    await userEvent.type(code, "123456");
    await userEvent.click(dialog().getByRole("button", { name: "Confirm" }));

    expect(await section().findByText(/^ABCD EFGH/)).toBeVisible();
    expect(sent).toEqual([
      { password: "secret" },
      { password: "secret", code: "123456" },
    ]);
  });

  it.each([
    [409, { reason: "already-on" }, /already on/],
    [429, {}, /Too many requests/],
    [503, {}, /not available for now/],
    [401, {}, /no longer signed in/],
    [500, {}, /did not confirm the change/],
  ])("says why after %i", async (status, body, words) => {
    first = [refusal(status, body)];
    await open();
    await press("Turn on two-step sign-in");
    expect(await section().findByRole("alert")).toHaveTextContent(words);
  });

  it("gives up on Cancel, and turns nothing on", async () => {
    await setUp();
    await press("Cancel");
    expect(section().getByText("Two-step sign-in is off.")).toBeVisible();
    expect(sent).toEqual([]);
  });
});

describe("the recovery codes", () => {
  it.each([
    [0, /no recovery code left. Make new ones now/],
    [1, /# recovery code left. Make new ones soon/],
    [8, /You have 8 recovery codes left/],
  ])("says that %i are left", async (recoveryCodesLeft, words) => {
    isOn({ recoveryCodesLeft });
    await open();
    const text = new RegExp(
      words.source.replace("#", String(recoveryCodesLeft))
    );
    expect(section().getByText(text)).toBeVisible();
  });

  it("asks before it replaces them, then shows the new ones", async () => {
    isOn();
    await open();
    await press("Make new recovery codes");
    expect(
      dialog().getByText(/Your 8 remaining codes will stop/)
    ).toBeVisible();
    await userEvent.click(
      dialog().getByRole("button", { name: "Make new codes" })
    );

    expect(await section().findByText("NEW-CODE-0")).toBeVisible();
    expect(section().getByText(/Your old codes no longer work/)).toBeVisible();
  });
});

describe("turning it off", () => {
  beforeEach(() => isOn());

  it("sends a code, ends the other sessions unless told not to, and says so", async () => {
    await askOff();
    expect(dialog().getByRole("checkbox")).toBeChecked();
    await confirmOff();

    expect(await section().findByRole("status")).toHaveTextContent(
      "Two-step sign-in is off. 1 other session was signed out."
    );
    expect(sent).toEqual([
      { proof: { kind: "code", code: "123456" }, endOtherSessions: true },
    ]);
    await waitFor(() =>
      expect(
        section().getByRole("heading", { name: "Two-step sign-in" })
      ).toHaveFocus()
    );
  });

  it("also asks for the password when the last proof is old", async () => {
    first = [refusal(403, { reason: "password-required" })];
    await askOff();
    await confirmOff();

    const password = await screen.findByLabelText("Current password");
    expect(password).toHaveFocus();
    await userEvent.type(password, "secret");
    await confirmOff();
    await waitFor(() =>
      expect(sent.at(-1)).toEqual({
        proof: { kind: "code", code: "123456", password: "secret" },
        endOtherSessions: true,
      })
    );
  });

  it("sends an account without a password to Google first", async () => {
    first = [refusal(403, { reason: "sign-in-again" })];
    await askOff();
    await confirmOff();
    expect(
      await screen.findByRole("button", { name: "Continue with Google" })
    ).toBeVisible();
  });

  it("offers no passkey to an account without one", async () => {
    await open();
    await press("Turn off");
    expect(
      dialog().queryByRole("button", { name: "Use a passkey instead" })
    ).not.toBeInTheDocument();
  });

  it("sends what the passkey answered", async () => {
    passkeys = [
      {
        id: "laptop",
        name: "Laptop",
        backedUp: false,
        createdAt: "2026-12-20T09:05:00.000Z",
        lastUsedAt: null,
      },
    ];
    await open();
    await press("Turn off");
    await userEvent.click(
      dialog().getByRole("button", { name: "Use a passkey instead" })
    );
    expect(await screen.findByText("Two-step sign-in is off.")).toBeVisible();
    expect(sent).toEqual([
      {
        proof: { kind: "passkey", answer: { id: "signed" } },
        endOtherSessions: true,
      },
    ]);
  });

  it.each([
    [403, { reason: "wrong-code" }, /not right, or it has already been used/],
    [403, { reason: "codes-unavailable" }, /Use a recovery code/],
    [403, { reason: "passkey-refused" }, /passkey could not be checked/],
    [409, { reason: "not-on" }, /already off/],
    [429, {}, /Too many attempts/],
    [500, {}, /did not confirm the change/],
  ])("says why after %i %j, and stays on", async (status, body, words) => {
    first = [refusal(status, body)];
    await askOff();
    await confirmOff();
    expect(await dialog().findByRole("alert")).toHaveTextContent(words);
  });
});

it("speaks French", async () => {
  isOn();
  await open("fr");
  const region = within(
    screen.getByRole("region", { name: "Connexion en deux étapes" })
  );
  expect(region.getByText("Il vous reste 8 codes de secours.")).toBeVisible();
  await userEvent.click(region.getByRole("button", { name: "Désactiver" }));
  expect(
    screen.getByRole("dialog", {
      name: "Désactiver la connexion en deux étapes ?",
    })
  ).toBeVisible();
});
