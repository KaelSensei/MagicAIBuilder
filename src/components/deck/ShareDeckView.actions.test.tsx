/**
 * What the buttons of a shared deck's page answer: a copy, or the reason there
 * is none, in the reader's language (I-08).
 *
 * The page never reads the session (its deck is cached for every link holder),
 * so the server's refusal is all it knows. MSW plays the server, and only
 * Next's own navigation is replaced, so a link's href and the page the copy
 * opens keep the locale the app routes with.
 */
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { delay, http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ApiSharedDeck } from "@/lib/deck/share-types";
import { logger } from "@/lib/logger";
import { setupMsw } from "@/test/msw";
import { renderWithProviders, type TestLocale } from "@/test/render";
import { ShareDeckView } from "./ShareDeckView";

const { push, pathname } = vi.hoisted(() => ({
  push: vi.fn(),
  pathname: { current: "/share/abc123XYZ-_0" },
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

const FORK_ROUTE = "*/api/decks/deck-1/fork";

/** Asked before a copy; a signed-out reader gets a 401, which changes nothing. */
const server = setupMsw(
  http.get(
    "*/api/user/printing-preference",
    () => new HttpResponse(null, { status: 401 })
  )
);

const deck: ApiSharedDeck = {
  id: "deck-1",
  name: "Superfriends",
  format: "commander",
  targetBracket: 3,
  budget: null,
  cards: [],
};

/** The fork route's refusal, as it words it for a developer. */
function serverRefuses(status: number, error: string): void {
  server.use(
    http.post(FORK_ROUTE, () => HttpResponse.json({ error }, { status }))
  );
}

/** Opens the share page in a locale, at the address the app gives it there. */
function openSharePage(locale: TestLocale = "en"): void {
  pathname.current = `${locale === "fr" ? "/fr" : ""}/share/abc123XYZ-_0`;
  renderWithProviders(<ShareDeckView deck={deck} token="abc123XYZ-_0" />, {
    locale,
  });
}

/** Opens the share page in a locale and presses its copy button. */
async function pressFork(locale: TestLocale = "en"): Promise<void> {
  openSharePage(locale);
  await userEvent.click(
    screen.getByRole("button", {
      name: locale === "fr" ? "Copier ce deck" : "Fork this deck",
    })
  );
}

beforeEach(() => {
  push.mockReset();
});

describe("copying a shared deck", () => {
  it("offers a signed-out reader an account and a sign-in, both returning to the deck", async () => {
    serverRefuses(401, "Unauthorized");

    await pressFork();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "You need an account to copy this deck. You will come back to this page afterwards."
    );
    expect(
      screen.getByRole("link", { name: "Create account" })
    ).toHaveAttribute(
      "href",
      "/auth/signup?callbackUrl=%2Fshare%2Fabc123XYZ-_0"
    );
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute(
      "href",
      "/auth/signin?callbackUrl=%2Fshare%2Fabc123XYZ-_0"
    );
  });

  it("brings a French reader back to the French page", async () => {
    serverRefuses(401, "Unauthorized");

    await pressFork("fr");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Il faut un compte pour copier ce deck. Vous reviendrez ensuite sur cette page."
    );
    expect(screen.getByRole("link", { name: "Se connecter" })).toHaveAttribute(
      "href",
      "/fr/auth/signin?callbackUrl=%2Ffr%2Fshare%2Fabc123XYZ-_0"
    );
  });

  // The link opens private decks too, and the route copies public decks only.
  it("says a private deck cannot be copied, and offers no sign-in that would not help", async () => {
    serverRefuses(404, "Public deck not found");

    await pressFork();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "This deck is not public, so it cannot be copied. Its owner can make it public."
    );
    expect(
      screen.queryByRole("link", { name: "Sign in" })
    ).not.toBeInTheDocument();
  });

  it("says a failed copy can be tried again, never the server's own words, and leaves the button ready", async () => {
    serverRefuses(500, "Failed to fork deck");

    await pressFork();

    expect((await screen.findByRole("alert")).textContent).toBe(
      "The deck could not be copied. Try again."
    );
    expect(
      screen.getByRole("button", { name: "Fork this deck" })
    ).toBeEnabled();
    expect(push).not.toHaveBeenCalled();
  });

  it.each([
    [401, 0],
    [404, 0],
    [500, 1],
  ])(
    "reports a %i answer to the team %i time(s): a refusal the page explains is no error of ours",
    async (status, reports) => {
      const report = vi.spyOn(logger, "error").mockReturnValue(undefined);
      serverRefuses(status, "Refused");

      await pressFork();
      await screen.findByRole("alert");

      expect(report).toHaveBeenCalledTimes(reports);
      report.mockRestore();
    }
  );

  it("cannot be pressed again while the copy is being made, so there is only one", async () => {
    server.use(http.post(FORK_ROUTE, () => delay("infinite")));

    await pressFork();

    expect(
      await screen.findByRole("button", { name: "Importing…" })
    ).toBeDisabled();
  });

  it("answers the same when the network drops", async () => {
    server.use(http.post(FORK_ROUTE, () => HttpResponse.error()));

    await pressFork();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "The deck could not be copied. Try again."
    );
  });

  it("takes the refusal away while the reader tries again, then opens the copy in the reader's language", async () => {
    serverRefuses(500, "Failed to fork deck");
    await pressFork("fr");
    await screen.findByRole("alert");
    server.use(
      http.post(FORK_ROUTE, () =>
        HttpResponse.json({ id: "copy-1" }, { status: 201 })
      )
    );

    await userEvent.click(
      screen.getByRole("button", { name: "Copier ce deck" })
    );

    expect(
      await screen.findByRole("button", { name: "Importé !" })
    ).toBeDisabled();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(push).toHaveBeenCalledExactlyOnceWith("/fr/builder/copy-1");
  });
});

describe("copying the shared page's link", () => {
  it("says so when the browser refuses the clipboard", async () => {
    openSharePage();
    const user = userEvent.setup();
    vi.spyOn(navigator.clipboard, "writeText").mockRejectedValueOnce(
      new DOMException("Write permission denied.", "NotAllowedError")
    );

    await user.click(screen.getByRole("button", { name: "Copy link" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "The link could not be copied. Copy it from the address bar."
    );
  });

  it("confirms the copy and takes an earlier refusal away", async () => {
    openSharePage();
    const user = userEvent.setup();
    vi.spyOn(navigator.clipboard, "writeText").mockRejectedValueOnce(
      new DOMException("Write permission denied.", "NotAllowedError")
    );
    await user.click(screen.getByRole("button", { name: "Copy link" }));
    await screen.findByRole("alert");

    await user.click(screen.getByRole("button", { name: "Copy link" }));

    expect(
      await screen.findByRole("button", { name: "Copied!" })
    ).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(await navigator.clipboard.readText()).toBe(location.href);
  });
});
