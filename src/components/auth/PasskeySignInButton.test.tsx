/**
 * Signing in with a passkey as a visitor does it, from the button and from the
 * browser's autofill.
 *
 * Sociable: the real form, hook and catalogues. MSW stands in for the route of
 * the options. Auth.js's `signIn` and the browser's own question are replaced:
 * jsdom has neither.
 */
import { act, screen, waitFor } from "@testing-library/react";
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
import { setupMsw } from "@/test/msw";
import { renderWithProviders } from "@/test/render";
import { SignInForm } from "./SignInForm";

const { signIn, browser } = vi.hoisted(() => ({
  signIn: vi.fn(),
  browser: {
    startAuthentication: vi.fn(),
    browserSupportsWebAuthnAutofill: vi.fn(),
    cancelCeremony: vi.fn(),
  },
}));
vi.mock(import("next-auth/react"), async (importOriginal) => ({
  ...(await importOriginal()),
  signIn,
}));
vi.mock(import("@simplewebauthn/browser"), async (importOriginal) => ({
  ...(await importOriginal()),
  startAuthentication: browser.startAuthentication,
  browserSupportsWebAuthnAutofill: browser.browserSupportsWebAuthnAutofill,
  WebAuthnAbortService: {
    createNewAbortSignal: () => new AbortController().signal,
    cancelCeremony: browser.cancelCeremony,
  },
}));
vi.mock(import("next/navigation"), async (importOriginal) => {
  const original = await importOriginal();
  return {
    ...original,
    useSearchParams: () =>
      new original.ReadonlyURLSearchParams(
        new URLSearchParams({ callbackUrl: "https://evil.test" })
      ),
  };
});

/** How many challenges the page asked for. */
let challenges: number;
const server = setupMsw(
  http.post("/api/auth/passkey/options", () => {
    challenges += 1;
    return HttpResponse.json({ options: { challenge: `c${challenges}` } });
  })
);

const never = new Promise<never>(() => undefined);
const button = () =>
  screen.getByRole("button", { name: "Sign in with a passkey" });

/** The questions asked of the browser: a window of its own, or the address field. */
const questions = () =>
  browser.startAuthentication.mock.calls.map(([asked]) =>
    asked.useBrowserAutofill ? "autofill" : "window"
  );

// The code loads it on demand: the first load of a run is slower than a test waits.
beforeAll(async () => void (await import("@simplewebauthn/browser")));
beforeEach(() => {
  vi.stubGlobal("PublicKeyCredential", class {});
  challenges = 0;
  signIn.mockReset().mockResolvedValue({ ok: true });
  browser.startAuthentication.mockReset().mockResolvedValue({ id: "signed" });
  browser.browserSupportsWebAuthnAutofill.mockReset().mockResolvedValue(false);
  browser.cancelCeremony.mockReset();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("the passkey button", () => {
  it("gives the browser's answer to Auth.js, which starts the session", async () => {
    renderWithProviders(<SignInForm />);
    await userEvent.click(button());

    await waitFor(() =>
      expect(signIn).toHaveBeenCalledWith("passkey", {
        assertion: JSON.stringify({ id: "signed" }),
        redirect: false,
        // An address that is not a page of the site is replaced.
        callbackUrl: "/decks",
      })
    );
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("says that a passkey did not open the site, and can be tried again", async () => {
    signIn.mockResolvedValue({ error: "CredentialsSignin" });
    renderWithProviders(<SignInForm />);
    await userEvent.click(button());

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "This passkey did not open the site."
    );
    expect(button()).toHaveAttribute("aria-disabled", "false");
  });

  it("says so when the site has no challenge to give", async () => {
    server.use(
      http.post(
        "/api/auth/passkey/options",
        () => new HttpResponse(null, { status: 503 })
      )
    );
    renderWithProviders(<SignInForm />);
    await userEvent.click(button());

    expect(await screen.findByRole("alert")).toBeVisible();
    expect(browser.startAuthentication).not.toHaveBeenCalled();
  });

  it("says nothing when the visitor closes the browser's question", async () => {
    browser.startAuthentication.mockRejectedValue(
      Object.assign(new Error(), { name: "NotAllowedError" })
    );
    renderWithProviders(<SignInForm />);
    await userEvent.click(button());

    await waitFor(() => expect(questions()).toEqual(["window"]));
    await waitFor(() =>
      expect(button()).toHaveAttribute("aria-disabled", "false")
    );
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(signIn).not.toHaveBeenCalled();
  });

  it.each([
    [
      "a browser without passkeys",
      () => vi.stubGlobal("PublicKeyCredential", undefined),
    ],
    [
      "an address passkeys are not made for",
      () => vi.stubEnv("NEXT_PUBLIC_BASE_URL", "https://decks.test"),
    ],
  ])("is not there in %s, and nothing is asked", async (_name, arrange) => {
    arrange();
    renderWithProviders(<SignInForm />);

    expect(screen.getByLabelText("Email")).toBeVisible();
    expect(
      screen.queryByRole("button", { name: /passkey/ })
    ).not.toBeInTheDocument();
    expect(challenges).toBe(0);
    vi.unstubAllEnvs();
  });
});

describe("the browser's autofill", () => {
  beforeEach(() => {
    browser.browserSupportsWebAuthnAutofill.mockResolvedValue(true);
  });

  it("signs in with the passkey picked in the address field", async () => {
    renderWithProviders(<SignInForm />);

    await waitFor(() => expect(signIn).toHaveBeenCalledOnce());
    expect(questions()).toEqual(["autofill"]);
  });

  it("asks for no challenge in a browser that cannot do it", async () => {
    browser.browserSupportsWebAuthnAutofill.mockResolvedValue(false);
    renderWithProviders(<SignInForm />);

    await waitFor(() =>
      expect(browser.browserSupportsWebAuthnAutofill).toHaveBeenCalled()
    );
    await act(async () => undefined);
    expect(challenges).toBe(0);
  });

  it("gives way to the button", async () => {
    browser.startAuthentication.mockReturnValueOnce(never);
    renderWithProviders(<SignInForm />);
    await waitFor(() => expect(questions()).toEqual(["autofill"]));

    await userEvent.click(button());

    await waitFor(() => expect(questions()).toEqual(["autofill", "window"]));
    // Ended before the window opened, not after: it would have closed it.
    const [ended = 0] = browser.cancelCeremony.mock.invocationCallOrder;
    const [, opened = 0] = browser.startAuthentication.mock.invocationCallOrder;
    expect(ended).toBeGreaterThan(0);
    expect(ended).toBeLessThan(opened);
  });

  it("takes a new challenge before the last one is too old", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    browser.startAuthentication.mockReturnValue(never);
    renderWithProviders(<SignInForm />);
    await waitFor(() => expect(questions()).toHaveLength(1));

    await act(() => vi.advanceTimersByTimeAsync(4 * 60_000));

    await waitFor(() => expect(questions()).toHaveLength(2));
    expect(browser.startAuthentication).toHaveBeenLastCalledWith(
      expect.objectContaining({ optionsJSON: { challenge: "c2" } })
    );
  });

  it("stops with the page", async () => {
    browser.startAuthentication.mockReturnValue(never);
    const { unmount } = renderWithProviders(<SignInForm />);
    await waitFor(() => expect(questions()).toHaveLength(1));

    unmount();

    expect(browser.cancelCeremony).toHaveBeenCalledOnce();
  });
});
