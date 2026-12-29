/**
 * "Show help panels again" on Settings → Account (I-64 requirement 5.3).
 */
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { SessionContext } from "next-auth/react";
import { beforeEach, expect, it } from "vitest";
import { WhatsThisPanel } from "@/components/help/WhatsThisPanel";
import { setupMsw } from "@/test/msw";
import { renderWithProviders } from "@/test/render";
import { HelpPanelsSection } from "./HelpPanelsSection";

const ROUTE = "/api/user/help-panels";
const PLAYER = {
  user: { id: "ada" },
  expires: "2099-01-01T00:00:00.000Z",
} as const;

let sent: unknown[];

const server = setupMsw(
  http.put(ROUTE, async ({ request }) => {
    sent.push(await request.json());
    return HttpResponse.json({ kept: true });
  })
);

beforeEach(() => {
  sent = [];
  localStorage.clear();
});

const press = () =>
  userEvent.click(
    screen.getByRole("button", { name: "Show help panels again" })
  );

it("shows every panel again, on the account and in this browser", async () => {
  localStorage.setItem("mab-help-panels", "collection");
  const { queryClient, unmount } = renderWithProviders(<HelpPanelsSection />, {
    session: PLAYER,
  });

  await press();

  await waitFor(() =>
    expect(screen.getByRole("status")).toHaveTextContent(
      "The help panels show again."
    )
  );
  expect(sent).toEqual([{ showAgain: true }]);
  expect(localStorage).toHaveLength(0);

  // Back to the page, which may still hold what its server read before.
  unmount();
  renderWithProviders(
    <WhatsThisPanel panel="collection" dismissed={["collection"]} />,
    { session: PLAYER, queryClient }
  );
  expect(screen.getByText("What is the collection for?")).toBeVisible();
});

it("says that it failed, and works at the next press", async () => {
  server.use(
    http.put(ROUTE, () => new HttpResponse(null, { status: 500 }), {
      once: true,
    })
  );
  renderWithProviders(<HelpPanelsSection />, { session: PLAYER });

  await press();
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "The help panels could not be shown again. Try again."
  );

  await press();
  await waitFor(() =>
    expect(screen.queryByRole("alert")).not.toBeInTheDocument()
  );
  expect(screen.getByRole("status")).toHaveTextContent(
    "The help panels show again."
  );
});

it("reaches the account even when the page does not know the player yet", async () => {
  renderWithProviders(
    <SessionContext.Provider
      value={{ status: "loading", data: null, update: async () => null }}
    >
      <HelpPanelsSection />
    </SessionContext.Provider>
  );

  await press();

  await waitFor(() =>
    expect(screen.getByRole("status")).toHaveTextContent(
      "The help panels show again."
    )
  );
  expect(sent).toEqual([{ showAgain: true }]);
});
