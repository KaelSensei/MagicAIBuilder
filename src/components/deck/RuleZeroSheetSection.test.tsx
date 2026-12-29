/**
 * I-15: opening the sheet loads it, a signed-out player is told to sign in
 * instead of being shown a form, and a load that fails says the sheet could
 * not be loaded and offers to try again.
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
import { aDeck } from "@/test/builders/deck";
import { setupMsw } from "@/test/msw";
import { renderWithProviders } from "@/test/render";

const RULE_ZERO_ROUTE = "/api/decks/:deckId/rule-zero";

const DECK = aDeck({ id: "deck-1" });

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

const LOAD_FAILED = "The rule 0 sheet could not be loaded.";
const SAVE_FAILED = "The sheet could not be saved. Try again.";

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
function loadAnswers(answer: () => Response | Promise<Response>): void {
  server.use(http.get(RULE_ZERO_ROUTE, answer));
}

/** The first load gets `answer()`; later loads fall through to `loadAnswers`. */
function firstLoadAnswers(answer: () => Response): void {
  server.use(http.get(RULE_ZERO_ROUTE, answer, { once: true }));
}

/** A 500 with no body, as the route sends when the database is down. */
function aServerError(): Response {
  return new HttpResponse(null, { status: 500 });
}

describe("RuleZeroSheetSection", () => {
  it("does not fetch until the player opens the sheet, then shows the declared house rules", async () => {
    loadAnswers(() => HttpResponse.json({ sheet: SHEET }));
    const user = userEvent.setup();
    renderWithProviders(<RuleZeroSheetSection deck={DECK} />);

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

  it.each([401, 403])(
    "asks a signed-out player (%i) to sign in, and shows neither the form nor Try again",
    async (status) => {
      loadAnswers(() =>
        HttpResponse.json({ error: "Unauthorized" }, { status })
      );
      const user = userEvent.setup();
      renderWithProviders(<RuleZeroSheetSection deck={DECK} />);

      await user.click(screen.getByRole("button", { name: "Rule 0 sheet" }));

      expect(
        await screen.findByText("Sign in to record a rule 0 sheet.")
      ).toBeInTheDocument();
      expect(
        screen.queryByRole("button", { name: "Save sheet" })
      ).not.toBeInTheDocument();
      expect(
        screen.queryByRole("button", { name: "Try again" })
      ).not.toBeInTheDocument();
    }
  );

  it("shows the empty state when the owner has no sheet", async () => {
    loadAnswers(() => HttpResponse.json({ sheet: null }));
    const user = userEvent.setup();
    renderWithProviders(<RuleZeroSheetSection deck={DECK} />);

    await user.click(screen.getByRole("button", { name: "Rule 0 sheet" }));

    expect(
      await screen.findByText(
        "No sheet yet. Record what you want the table to know."
      )
    ).toBeInTheDocument();
  });

  describe("when the sheet fails to load", () => {
    it.each<[string, () => Response]>([
      ["the route answers a server error", aServerError],
      ["the request fails on the network", () => HttpResponse.error()],
      ["the body is not a sheet", () => HttpResponse.json({ sheet: "?" })],
    ])(
      "says the sheet could not be loaded, not that a save failed, when %s",
      async (_case, answer) => {
        loadAnswers(answer);
        const user = userEvent.setup();
        renderWithProviders(<RuleZeroSheetSection deck={DECK} />);

        await user.click(screen.getByRole("button", { name: "Rule 0 sheet" }));

        expect(await screen.findByText(LOAD_FAILED)).toBeInTheDocument();
        expect(screen.getByRole("status")).toHaveTextContent(LOAD_FAILED);
        expect(screen.queryByText(SAVE_FAILED)).not.toBeInTheDocument();
        expect(
          screen.getByRole("button", { name: "Try again" })
        ).toBeInTheDocument();
      }
    );

    it("loads the sheet again on Try again, and shows the editor with the saved house rules", async () => {
      loadAnswers(() => HttpResponse.json({ sheet: SHEET }));
      firstLoadAnswers(aServerError);
      const user = userEvent.setup();
      renderWithProviders(<RuleZeroSheetSection deck={DECK} />);

      await user.click(screen.getByRole("button", { name: "Rule 0 sheet" }));
      await user.click(
        await screen.findByRole("button", { name: "Try again" })
      );

      expect(
        await screen.findByRole("textbox", { name: "House rules" })
      ).toHaveValue("No mass land denial.");
      expect(screen.queryByText(LOAD_FAILED)).not.toBeInTheDocument();
      expect(sent).toEqual([
        "GET /api/decks/deck-1/rule-zero",
        "GET /api/decks/deck-1/rule-zero",
      ]);
    });

    it("shows the loading line while Try again reloads the sheet", async () => {
      const secondAnswer = Promise.withResolvers<void>();
      loadAnswers(async () => {
        await secondAnswer.promise;
        return HttpResponse.json({ sheet: SHEET });
      });
      firstLoadAnswers(aServerError);
      const user = userEvent.setup();
      renderWithProviders(<RuleZeroSheetSection deck={DECK} />);

      await user.click(screen.getByRole("button", { name: "Rule 0 sheet" }));
      await user.click(
        await screen.findByRole("button", { name: "Try again" })
      );

      expect(screen.getByRole("status")).toHaveTextContent(
        "Loading the rule 0 sheet"
      );
      expect(screen.queryByText(LOAD_FAILED)).not.toBeInTheDocument();
      secondAnswer.resolve();
      expect(
        await screen.findByRole("textbox", { name: "House rules" })
      ).toBeInTheDocument();
    });

    it("reads the failure in French", async () => {
      loadAnswers(aServerError);
      const user = userEvent.setup();
      renderWithProviders(<RuleZeroSheetSection deck={DECK} />, {
        locale: "fr",
      });

      await user.click(
        screen.getByRole("button", { name: "Feuille de règle 0" })
      );

      expect(
        await screen.findByText(
          "La feuille de règle 0 n'a pas pu être chargée."
        )
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Réessayer" })
      ).toBeInTheDocument();
    });
  });

  it("still says a failed save could not be saved (pinned: the save message is unchanged)", async () => {
    loadAnswers(() => HttpResponse.json({ sheet: SHEET }));
    server.use(http.patch(RULE_ZERO_ROUTE, aServerError));
    const user = userEvent.setup();
    renderWithProviders(<RuleZeroSheetSection deck={DECK} />);

    await user.click(screen.getByRole("button", { name: "Rule 0 sheet" }));
    await screen.findByRole("textbox", { name: "House rules" });
    await user.click(screen.getByRole("button", { name: "Save sheet" }));

    expect(await screen.findByText(SAVE_FAILED)).toBeInTheDocument();
    expect(screen.queryByText(LOAD_FAILED)).not.toBeInTheDocument();
    expect(sent).toEqual([
      "GET /api/decks/deck-1/rule-zero",
      "PATCH /api/decks/deck-1/rule-zero",
    ]);
  });
});
