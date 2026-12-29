/**
 * What the public deck page's actions answer when the player gets no copy, no
 * bookmark or no link: the reason, and what helps (I-08). The happy paths are
 * in `PublicDeckActions.test.tsx`.
 *
 * MSW plays the server, and only Next's own navigation is replaced, so every
 * link keeps the locale the app routes with.
 */
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { delay, http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { setupMsw } from "@/test/msw";
import { renderWithProviders, type TestLocale } from "@/test/render";
import { PublicDeckActions } from "./PublicDeckActions";

const { push, pathname } = vi.hoisted(() => ({
  push: vi.fn(),
  pathname: { current: "/deck/source" },
}));
vi.mock(import("next/navigation"), async (importOriginal) => ({
  ...(await importOriginal()),
  usePathname: () => pathname.current,
  useRouter: () => ({
    bfcacheId: "test",
    back: vi.fn(),
    forward: vi.fn(),
    refresh: vi.fn(),
    push,
    replace: vi.fn(),
    prefetch: vi.fn(),
  }),
}));

const FORK_ROUTE = "*/api/decks/source/fork";
const SAVE_ROUTE = "*/api/community/decks/source/save";

/**
 * A player who saved no printing rule. No other handler: a request the visitor's page should not
 * send fails the test.
 */
const server = setupMsw(
  http.get("*/api/user/printing-preference", () =>
    HttpResponse.json({ isSaved: false })
  )
);

/** Shows the actions of the public deck "source" to a visitor or a player. */
function showActions(
  isSignedIn: boolean,
  locale: TestLocale = "en"
): ReturnType<typeof userEvent.setup> {
  const user = userEvent.setup();
  pathname.current = `${locale === "fr" ? "/fr" : ""}/deck/source`;
  renderWithProviders(
    <PublicDeckActions
      deckId="source"
      deckName="Original"
      isSignedIn={isSignedIn}
    />,
    { locale }
  );
  return user;
}

function press(
  user: ReturnType<typeof userEvent.setup>,
  name: string
): Promise<void> {
  return user.click(screen.getByRole("button", { name }));
}

beforeEach(() => {
  push.mockReset();
});

describe("a visitor without an account", () => {
  it("is told that copying needs an account, with the way back to the deck, and nothing is sent", async () => {
    const user = showActions(false);

    await press(user, "Fork deck");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "You need an account to copy this deck. You will come back to this page afterwards."
    );
    expect(
      screen.getByRole("link", { name: "Create account" })
    ).toHaveAttribute("href", "/auth/signup?callbackUrl=%2Fdeck%2Fsource");
  });

  it("is told that saving needs an account, in French, with the way back to the French page", async () => {
    const user = showActions(false, "fr");

    await press(user, "Enregistrer le deck");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Il faut un compte pour enregistrer ce deck. Vous reviendrez ensuite sur cette page."
    );
    expect(screen.getByRole("link", { name: "Se connecter" })).toHaveAttribute(
      "href",
      "/fr/auth/signin?callbackUrl=%2Ffr%2Fdeck%2Fsource"
    );
  });
});

describe("a signed-in player whose request is refused", () => {
  it("is offered a sign-in when the session ended before the copy", async () => {
    server.use(
      http.post(FORK_ROUTE, () =>
        HttpResponse.json({ error: "Unauthorized" }, { status: 401 })
      )
    );
    const user = showActions(true);

    await press(user, "Fork deck");

    expect(
      await screen.findByRole("link", { name: "Sign in" })
    ).toHaveAttribute("href", "/auth/signin?callbackUrl=%2Fdeck%2Fsource");
  });

  it("is offered a sign-in when the session ended before the save", async () => {
    server.use(
      http.post(SAVE_ROUTE, () =>
        HttpResponse.json({ error: "Unauthorized" }, { status: 401 })
      )
    );
    const user = showActions(true);

    await press(user, "Save deck");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "You need an account to save this deck."
    );
  });

  it.each([
    [
      404,
      "This deck is not public, so it cannot be copied. Its owner can make it public.",
    ],
    [500, "The deck could not be copied. Try again."],
  ])("reads why the deck was not copied after a %i", async (status, reason) => {
    server.use(http.post(FORK_ROUTE, () => HttpResponse.json({}, { status })));
    const user = showActions(true);

    await press(user, "Fork deck");

    expect((await screen.findByRole("alert")).textContent).toBe(reason);
    expect(screen.getByRole("button", { name: "Fork deck" })).toBeEnabled();
    expect(push).not.toHaveBeenCalled();
  });
});

describe("a save on its way", () => {
  it("shows the button busy until the server answers", async () => {
    server.use(http.post(SAVE_ROUTE, () => delay("infinite")));
    const user = showActions(true);

    await press(user, "Save deck");

    expect(
      await screen.findByRole("button", { name: "Saving deck" })
    ).toBeDisabled();
  });
});

describe("a copy that worked", () => {
  it("keeps the button busy while the builder opens, so a second press makes no second copy", async () => {
    server.use(
      http.post(FORK_ROUTE, () =>
        HttpResponse.json({ id: "copy-1" }, { status: 201 })
      )
    );
    const user = showActions(true, "fr");

    await press(user, "Dupliquer le deck");

    await waitFor(() =>
      expect(push).toHaveBeenCalledExactlyOnceWith("/fr/builder/copy-1")
    );
    expect(
      screen.getByRole("button", { name: "Duplication du deck" })
    ).toBeDisabled();
  });
});

describe("sharing the page", () => {
  /** Gives the browser a share sheet that ends as `share` does. */
  function withShareSheet(share: () => Promise<void>): void {
    Object.defineProperty(navigator, "share", {
      configurable: true,
      value: share,
    });
  }

  afterEach(() => {
    Reflect.deleteProperty(navigator, "share");
  });

  it("says so when the browser has no share sheet and refuses the clipboard", async () => {
    const user = showActions(true);
    vi.spyOn(navigator.clipboard, "writeText").mockRejectedValueOnce(
      new DOMException("Write permission denied.", "NotAllowedError")
    );

    await press(user, "Share deck");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "The link could not be copied. Copy it from the address bar."
    );
  });

  it("says nothing when the player closes the share sheet, and does not call the deck shared", async () => {
    const share = vi
      .fn<() => Promise<void>>()
      .mockRejectedValue(new DOMException("Share canceled", "AbortError"));
    withShareSheet(share);
    const user = showActions(true);
    const writeText = vi.spyOn(navigator.clipboard, "writeText");

    await press(user, "Share deck");

    await waitFor(() => expect(share).toHaveBeenCalledOnce());
    expect(
      screen.getByRole("button", { name: "Share deck" })
    ).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(writeText).not.toHaveBeenCalled();
  });

  it("copies the link when the share sheet fails to open", async () => {
    withShareSheet(() =>
      Promise.reject(new DOMException("Not allowed", "NotAllowedError"))
    );
    const user = showActions(true);

    await press(user, "Share deck");

    expect(
      await screen.findByRole("button", { name: "Deck shared" })
    ).toBeInTheDocument();
    expect(await navigator.clipboard.readText()).toBe(location.href);
  });
});
