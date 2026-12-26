import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { screen, fireEvent, waitFor } from "@testing-library/react";
import { renderWithIntl } from "@/test/render-with-intl";
import { recordToasts } from "@/test/toast-recorder";
import { recordedToasts } from "@/test/toast-text";
import { TOUCH_MIN_HEIGHT, TOUCH_MIN_WIDTH } from "@/components/ui/target-size";
import { VoteButtons } from "./VoteButtons";

const raised = recordToasts();

function renderButtons(props: Partial<Parameters<typeof VoteButtons>[0]> = {}) {
  return renderWithIntl(
    <VoteButtons
      deckId="deck-1"
      deckName="Atraxa counters"
      score={3}
      viewerVote={null}
      canVote
      {...props}
    />
  );
}

function mockVoteResponse(body: unknown, ok = true) {
  return vi.fn().mockResolvedValue({
    ok,
    status: ok ? 200 : 500,
    json: async () => body,
  });
}

describe("VoteButtons", () => {
  beforeEach(() => {
    raised.mockClear();
    vi.stubGlobal("fetch", mockVoteResponse({ score: 4, viewerVote: 1 }));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("shows the current score", () => {
    renderButtons();
    expect(screen.getByText("3")).toBeDefined();
  });

  // I-117 requirement 6.1: two arrows of 26 px stood side by side with a link.
  it("gives each arrow a thumb's size on a touch screen", () => {
    renderButtons();

    for (const arrow of screen.getAllByRole("button")) {
      expect(arrow).toHaveClass(TOUCH_MIN_HEIGHT, TOUCH_MIN_WIDTH);
    }
  });

  it("marks the viewer's own vote as pressed", () => {
    renderButtons({ viewerVote: 1 });

    expect(screen.getByRole("button", { name: /upvote/i })).toHaveProperty(
      "ariaPressed",
      "true"
    );
    expect(screen.getByRole("button", { name: /downvote/i })).toHaveProperty(
      "ariaPressed",
      "false"
    );
  });

  // I-49 requirement 2.5: the arrow's green or red was the only sign on screen
  // of the vote already cast.
  it("outlines the arrow of the viewer's own vote, and only that one", () => {
    renderButtons({ viewerVote: -1 });

    expect(screen.getByRole("button", { name: /downvote/i })).toHaveClass(
      "border-current"
    );
    expect(screen.getByRole("button", { name: /upvote/i })).not.toHaveClass(
      "border-current"
    );
  });

  it("posts an upvote and adopts the returned tally", async () => {
    renderButtons();

    fireEvent.click(screen.getByRole("button", { name: /upvote/i }));

    expect(await screen.findByText("4")).toBeDefined();
    expect(fetch).toHaveBeenCalledWith(
      "/api/community/decks/deck-1/vote",
      expect.objectContaining({ method: "POST" })
    );
  });

  // Clicking the direction already cast is how every familiar voting UI clears
  // a vote; a separate "remove" control would be redundant.
  it("clears the vote by clicking the direction already cast", async () => {
    vi.stubGlobal("fetch", mockVoteResponse({ score: 2, viewerVote: null }));
    renderButtons({ viewerVote: 1 });

    fireEvent.click(screen.getByRole("button", { name: /upvote/i }));

    await waitFor(() =>
      expect(fetch).toHaveBeenCalledWith(
        "/api/community/decks/deck-1/vote",
        expect.objectContaining({ method: "DELETE" })
      )
    );
  });

  it("disables both buttons for anonymous visitors", () => {
    renderButtons({ canVote: false });

    expect(screen.getByRole("button", { name: /upvote/i })).toHaveProperty(
      "disabled",
      true
    );
    expect(screen.getByRole("button", { name: /downvote/i })).toHaveProperty(
      "disabled",
      true
    );
  });

  it("sends no request when the viewer cannot vote", () => {
    renderButtons({ canVote: false });

    fireEvent.click(screen.getByRole("button", { name: /upvote/i }));

    expect(fetch).not.toHaveBeenCalled();
  });

  it("keeps the previous score when the request fails", async () => {
    vi.stubGlobal("fetch", mockVoteResponse({}, false));
    renderButtons();

    fireEvent.click(screen.getByRole("button", { name: /upvote/i }));

    await waitFor(() => expect(fetch).toHaveBeenCalled());
    expect(screen.getByText("3")).toBeDefined();
  });

  it("survives a network error without throwing", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    renderButtons();

    fireEvent.click(screen.getByRole("button", { name: /upvote/i }));

    await waitFor(() => expect(fetch).toHaveBeenCalled());
    expect(screen.getByText("3")).toBeDefined();
  });

  // I-38 requirement 5.3: the route refuses a player who votes too fast. The
  // control is two arrows wide, so a toast carries the words.
  it("says the votes come too fast, and keeps the previous score", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          Response.json({ error: "Too many votes" }, { status: 429 })
        )
    );
    renderButtons();

    fireEvent.click(screen.getByRole("button", { name: /upvote/i }));

    await waitFor(() =>
      expect(recordedToasts(raised)).toEqual([
        [
          "warning",
          "Too many actions in a short time. Wait a minute, then try again.",
        ],
      ])
    );
    expect(screen.getByText("3")).toBeInTheDocument();
  });
});
