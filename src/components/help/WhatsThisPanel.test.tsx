/**
 * The "What's this" panel at the top of a feature area (I-64 slice 8,
 * requirements 5.2 to 5.4): closed until the player opens it, never focused by
 * itself, and gone for good once dismissed, on the account or in the browser.
 *
 * MSW serves `/api/user/help-panels`; any other request fails the test.
 */
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { SessionContext } from "next-auth/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TOUCH_MIN_HEIGHT, TOUCH_MIN_WIDTH } from "@/components/ui/target-size";
import type { HelpPanelId } from "@/lib/help/help-panels";
import { setupMsw } from "@/test/msw";
import { renderWithProviders } from "@/test/render";
import { WhatsThisPanel } from "./WhatsThisPanel";

const ROUTE = "/api/user/help-panels";
const PLAYER = {
  user: { id: "ada" },
  expires: "2099-01-01T00:00:00.000Z",
} as const;
const TITLE = "What is the collection for?";

/** What the account's server holds, as the route answers it; null before the migration. */
let kept: readonly HelpPanelId[] | null;
let sent: unknown[];

const server = setupMsw(
  http.get(ROUTE, () => HttpResponse.json({ dismissed: kept })),
  http.put(ROUTE, async ({ request }) => {
    sent.push(await request.json());
    if (kept !== null) kept = ["collection"];
    return HttpResponse.json({ kept: kept !== null });
  })
);

beforeEach(() => {
  kept = [];
  sent = [];
  localStorage.clear();
});
afterEach(() => vi.restoreAllMocks());

function open(session: typeof PLAYER | null = PLAYER) {
  return renderWithProviders(<WhatsThisPanel panel="collection" />, {
    session,
  });
}

const title = () => screen.findByText(TITLE);
const dismissButton = () =>
  screen.findByRole("button", { name: "Do not show this help again" });

/** The place the panel takes, whether its words are to be seen or not. */
const place = () => screen.getByText(TITLE).closest("[data-help-panel]");

describe("a What's this panel", () => {
  it("shows its title only, opens on a press, and links to an article", async () => {
    open();

    await waitFor(() => expect(place()).not.toHaveClass("invisible"));
    expect((await title()).closest("details")).not.toHaveAttribute("open");
    expect(document.body).toHaveFocus();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    await userEvent.click(await title());

    expect((await title()).closest("details")).toHaveAttribute("open");
    expect(screen.getByRole("link", { name: /^Help: / })).toHaveAttribute(
      "href",
      "/help/cards-you-own"
    );
  });

  it("gives a finger 44 px", async () => {
    open();

    expect((await title()).closest("summary")).toHaveClass(TOUCH_MIN_HEIGHT);
    expect(await dismissButton()).toHaveClass(
      TOUCH_MIN_HEIGHT,
      TOUCH_MIN_WIDTH
    );
  });

  it("keeps its place, without its words, until the account answers", async () => {
    let answer = () => {};
    const answered = new Promise<void>((resolve) => {
      answer = resolve;
    });
    server.use(
      http.get(ROUTE, async () => {
        await answered;
        return HttpResponse.json({ dismissed: ["collection"] });
      })
    );
    const { queryClient } = open();
    expect(place()).toHaveClass("invisible");

    answer();
    await waitFor(() => expect(queryClient.isFetching()).toBe(0));

    // Taking the place back would move the page under the player's eyes.
    expect(place()).toHaveClass("invisible");
  });
});

describe("a dismissed panel", () => {
  it("says where to find it again, takes the focus of its button, and is kept on the account", async () => {
    const { unmount, queryClient } = open();
    await waitFor(() => expect(place()).not.toHaveClass("invisible"));

    await userEvent.click(await dismissButton());

    const news = screen.getByRole("status");
    expect(news).toHaveTextContent("This help is hidden.");
    expect(news).toHaveFocus();
    expect(screen.getByRole("link", { name: "account page" })).toHaveAttribute(
      "href",
      "/settings/account"
    );
    await waitFor(() => expect(sent).toEqual([{ dismiss: "collection" }]));
    expect(localStorage).toHaveLength(0);

    // The next visit of the page, in the same tab.
    unmount();
    const { container } = renderWithProviders(
      <WhatsThisPanel panel="collection" />,
      { session: PLAYER, queryClient }
    );
    expect(container).toBeEmptyDOMElement();
  });

  it("is kept in the browser for a guest, who is not asked of the server", async () => {
    server.use(http.get(ROUTE, () => HttpResponse.error()));
    const first = open(null);
    await waitFor(() => expect(place()).not.toHaveClass("invisible"));
    await userEvent.click(await dismissButton());
    first.unmount();

    const { queryClient } = open(null);

    await waitFor(() => expect(queryClient.isFetching()).toBe(0));
    expect(place()).toHaveClass("invisible");
    expect(sent).toEqual([]);
  });

  it("is kept in the browser while the account has no table for it", async () => {
    kept = null;
    const first = open();
    await waitFor(() => expect(place()).not.toHaveClass("invisible"));
    await userEvent.click(await dismissButton());
    await waitFor(() => expect(localStorage).toHaveLength(1));
    first.unmount();

    const { queryClient } = open();

    await waitFor(() => expect(queryClient.isFetching()).toBe(0));
    expect(place()).toHaveClass("invisible");
  });

  it("is simply shown again when the browser refuses its storage", async () => {
    const refuse = () => {
      throw new DOMException("denied", "SecurityError");
    };
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(refuse);
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(refuse);
    const first = open(null);
    await waitFor(() => expect(place()).not.toHaveClass("invisible"));
    await userEvent.click(await dismissButton());
    expect(screen.getByRole("status")).toHaveTextContent(
      "This help is hidden."
    );
    first.unmount();

    open(null);

    await waitFor(() => expect(place()).not.toHaveClass("invisible"));
  });
});

describe("a panel whose page already asked the account", () => {
  it("takes no place once dismissed, and asks nothing", () => {
    server.use(http.get(ROUTE, () => HttpResponse.error()));

    const { container } = renderWithProviders(
      <WhatsThisPanel panel="collection" dismissed={["collection"]} />,
      { session: PLAYER }
    );

    expect(container).toBeEmptyDOMElement();
  });

  it("is there at once otherwise, in French too", () => {
    renderWithProviders(<WhatsThisPanel panel="api-keys" dismissed={[]} />, {
      session: PLAYER,
      locale: "fr",
    });

    expect(
      screen.getByText("À quoi sert une clé API ?").closest("div")
    ).not.toHaveClass("invisible");
  });
});

it("is kept on the account when the player dismisses it before the session is known", async () => {
  renderWithProviders(
    <SessionContext.Provider
      value={{ status: "loading", data: null, update: async () => null }}
    >
      <WhatsThisPanel panel="collection" dismissed={[]} />
    </SessionContext.Provider>
  );

  await userEvent.click(await dismissButton());

  await waitFor(() => expect(sent).toEqual([{ dismiss: "collection" }]));
  expect(localStorage).toHaveLength(0);
});
