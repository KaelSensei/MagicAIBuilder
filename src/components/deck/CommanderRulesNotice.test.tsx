/**
 * The deck list's notice that the Commander rules changed (I-48 slice 5, requirements 3.3 and 3.5).
 * The route is the only fake, served by MSW.
 */
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  blockBrowserStorage,
  restoreBrowserStorage,
} from "@/test/browser-storage";
import { setupMsw } from "@/test/msw";
import { renderWithProviders } from "@/test/render";
import { CommanderRulesNotice } from "./CommanderRulesNotice";

const server = setupMsw();

/** Serves the route's answer and counts the requests. */
function serve(announcedOn: string, deckCount: number) {
  const served = { requests: 0 };
  server.use(
    http.get("*/api/decks/rules-changes", () => {
      served.requests += 1;
      return HttpResponse.json({ announcedOn, deckCount });
    })
  );
  return served;
}

const notice = () => screen.queryByRole("region", { name: /rules changed/ });

beforeEach(() => localStorage.clear());
afterEach(restoreBrowserStorage);

describe("CommanderRulesNotice", () => {
  it("says when the rules changed, how many decks are concerned and where to read more", async () => {
    serve("2026-02-09", 2);
    renderWithProviders(<CommanderRulesNotice />);

    expect(
      await screen.findByRole("region", {
        name: "The Commander rules changed on February 9, 2026",
      })
    ).toHaveTextContent("2 of your decks hold a card this change concerns.");
    expect(
      screen.getByRole("link", { name: "See what changed" })
    ).toHaveAttribute("href", expect.stringContaining("/rules/changes"));
  });

  it("speaks of one deck in the singular, and French to a French player", async () => {
    serve("2026-02-09", 1);
    renderWithProviders(<CommanderRulesNotice />, { locale: "fr" });

    expect(
      await screen.findByText(
        "1 de vos decks contient une carte concernée par ce changement."
      )
    ).toBeInTheDocument();
  });

  it("shows nothing when no deck is concerned", async () => {
    const served = serve("2026-02-09", 0);
    renderWithProviders(<CommanderRulesNotice />);

    await waitFor(() => expect(served.requests).toBe(1));
    expect(notice()).toBeNull();
  });

  it("stays hidden once dismissed, until a newer announcement", async () => {
    const user = userEvent.setup();
    serve("2026-02-09", 2);
    const first = renderWithProviders(<CommanderRulesNotice />);
    await user.click(
      await screen.findByRole("button", { name: "Hide this notice" })
    );
    expect(notice()).toBeNull();
    first.unmount();

    const again = serve("2026-02-09", 2);
    const second = renderWithProviders(<CommanderRulesNotice />);
    await waitFor(() => expect(again.requests).toBe(1));
    expect(notice()).toBeNull();
    second.unmount();

    serve("2026-12-14", 1);
    renderWithProviders(<CommanderRulesNotice />);
    expect(
      await screen.findByRole("region", {
        name: "The Commander rules changed on December 14, 2026",
      })
    ).toBeInTheDocument();
  });

  it("can still be dismissed when the browser refuses storage", async () => {
    const user = userEvent.setup();
    blockBrowserStorage();
    serve("2026-02-09", 2);
    renderWithProviders(<CommanderRulesNotice />);

    await user.click(
      await screen.findByRole("button", { name: "Hide this notice" })
    );

    expect(notice()).toBeNull();
  });
});
