/**
 * I-15 slice 1: opening the sheet loads it, and a signed-out player is told
 * to sign in instead of being shown a form.
 *
 * Sociable: the section, its editor and the response parser run for real.
 * MSW answers the deck's Rule 0 route, and fails a test that sends a request
 * no handler serves.
 */
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import { RuleZeroSheetSection } from "@/components/deck/RuleZeroSheetSection";
import { setupMsw } from "@/test/msw";
import { renderWithProviders } from "@/test/render";

const RULE_ZERO_ROUTE = "/api/decks/:deckId/rule-zero";

const SHEET = {
  id: "sheet-1",
  deckId: "deck-1",
  speed: "core",
  winConditions: ["Combat damage"],
  combos: { present: false, note: "" },
  extraTurns: { present: false, note: "" },
  resourceDenial: { present: false, note: "" },
  proxyCount: 0,
  houseRules: "No mass land denial.",
  createdAt: "2026-11-20T12:00:00.000Z",
  updatedAt: "2026-11-20T12:00:00.000Z",
};

const server = setupMsw();

/** Every request the section sent, as "METHOD /path", in order. */
const sent: string[] = [];
server.events.on("request:start", ({ request }) => {
  sent.push(`${request.method} ${new URL(request.url).pathname}`);
});

beforeEach(() => {
  sent.splice(0);
});

/** The Rule 0 route answers every load with `answer()`. */
function loadAnswers(answer: () => Response): void {
  server.use(http.get(RULE_ZERO_ROUTE, answer));
}

describe("RuleZeroSheetSection", () => {
  it("does not fetch until the player opens the sheet, then shows the declared house rules", async () => {
    loadAnswers(() => HttpResponse.json({ sheet: SHEET }));
    const user = userEvent.setup();
    renderWithProviders(<RuleZeroSheetSection deckId="deck-1" />);

    expect(sent).toEqual([]);
    await user.click(screen.getByRole("button", { name: "Rule 0 sheet" }));

    expect(
      await screen.findByRole("textbox", { name: "House rules" })
    ).toHaveValue("No mass land denial.");
    expect(sent).toEqual(["GET /api/decks/deck-1/rule-zero"]);
    expect(
      screen.queryByRole("button", { name: /share/i })
    ).not.toBeInTheDocument();
  });

  it("asks a signed-out player to sign in and does not show the form", async () => {
    loadAnswers(() =>
      HttpResponse.json({ error: "Unauthorized" }, { status: 401 })
    );
    const user = userEvent.setup();
    renderWithProviders(<RuleZeroSheetSection deckId="deck-1" />);

    await user.click(screen.getByRole("button", { name: "Rule 0 sheet" }));

    expect(
      await screen.findByText("Sign in to record a rule 0 sheet.")
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Save sheet" })
    ).not.toBeInTheDocument();
  });

  it("shows the empty state when the owner has no sheet", async () => {
    loadAnswers(() => HttpResponse.json({ sheet: null }));
    const user = userEvent.setup();
    renderWithProviders(<RuleZeroSheetSection deckId="deck-1" />);

    await user.click(screen.getByRole("button", { name: "Rule 0 sheet" }));

    expect(
      await screen.findByText(
        "No sheet yet. Record what you want the table to know."
      )
    ).toBeInTheDocument();
  });
});
