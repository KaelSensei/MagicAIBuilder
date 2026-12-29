import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithIntl } from "@/test/render-with-intl";

vi.mock(
  import("@/i18n/navigation"),
  () => import("@/test/i18n-navigation-stub")
);

import type { DeckRatingsResponse } from "@/lib/community/community-contracts";
import { DeckRatingPanel } from "./DeckRatingPanel";

const EMPTY_AGGREGATE: DeckRatingsResponse = {
  average: 0,
  count: 0,
  histogram: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
  badge: null,
  reviews: [],
  viewerRating: null,
};

function aggregate(
  overrides: Partial<DeckRatingsResponse> = {}
): DeckRatingsResponse {
  return { ...EMPTY_AGGREGATE, ...overrides };
}

/** The row the ratings route answers to a POST: the saved rating with its ids and date. */
const SAVED_RATING = {
  id: "rating-1",
  userId: "u-1",
  deckId: "deck-1",
  rating: 4,
  title: null,
  body: null,
  helpfulCount: 0,
  createdAt: "2026-08-01T00:00:00.000Z",
};

/**
 * Resolves every GET with `data`; a POST answers the saved row (201) and a
 * DELETE the deleted count, as the route does, so a reload follows each write.
 */
function mockFetch(data: DeckRatingsResponse) {
  const fetchMock = vi
    .fn()
    .mockImplementation((_url: string, init?: RequestInit) => {
      if (!init?.method || init.method === "GET") {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => data,
        });
      }
      if (init.method === "DELETE") {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({ deleted: 1 }),
        });
      }
      return Promise.resolve({
        ok: true,
        status: 201,
        json: async () => SAVED_RATING,
      });
    });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

const defaultProps = { deckId: "deck-1", isOwner: false, isSignedIn: true };

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("DeckRatingPanel", () => {
  it("fetches and shows the aggregate on mount", async () => {
    const fetchMock = mockFetch(
      aggregate({
        average: 4.5,
        count: 12,
        histogram: { 1: 0, 2: 0, 3: 1, 4: 4, 5: 7 },
      })
    );
    renderWithIntl(<DeckRatingPanel {...defaultProps} />);

    expect(await screen.findByText(/12 ratings/i)).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/community/decks/deck-1/ratings",
      expect.objectContaining({ signal: expect.any(AbortSignal) })
    );
  });

  it("invites the first rating when there are none", async () => {
    mockFetch(aggregate());
    renderWithIntl(<DeckRatingPanel {...defaultProps} />);

    expect(await screen.findByText(/be the first/i)).toBeInTheDocument();
  });

  it("shows the community favourite badge when the API returns it", async () => {
    mockFetch(aggregate({ average: 4.8, count: 10, badge: "highly_rated" }));
    renderWithIntl(<DeckRatingPanel {...defaultProps} />);

    expect(await screen.findByText(/community favourite/i)).toBeInTheDocument();
  });

  it("POSTs the chosen rating and reloads the aggregate", async () => {
    const fetchMock = mockFetch(aggregate({ average: 4, count: 1 }));
    const user = userEvent.setup();
    renderWithIntl(<DeckRatingPanel {...defaultProps} />);

    await user.click(
      await screen.findByRole("button", { name: /rate 4 stars/i })
    );

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/community/decks/deck-1/ratings",
        expect.objectContaining({
          method: "POST",
          body: JSON.stringify({ rating: 4 }),
        })
      );
    });
    // One GET on mount, the POST, then a GET to refresh.
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("lets a voter remove their own rating", async () => {
    const fetchMock = mockFetch(
      aggregate({ average: 3, count: 1, viewerRating: 3 })
    );
    const user = userEvent.setup();
    renderWithIntl(<DeckRatingPanel {...defaultProps} />);

    await user.click(
      await screen.findByRole("button", { name: /remove my rating/i })
    );

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/community/decks/deck-1/ratings",
        expect.objectContaining({ method: "DELETE" })
      );
    });
  });

  it("keeps the newer deck's aggregate when an older request resolves last", async () => {
    interface StubResponse {
      readonly ok: boolean;
      readonly status: number;
      readonly json: () => Promise<unknown>;
    }
    let resolveOlder: (value: StubResponse) => void = () => {};
    const older = new Promise<StubResponse>((resolve) => {
      resolveOlder = resolve;
    });
    vi.stubGlobal(
      "fetch",
      vi.fn((url: string) => {
        if (url.includes("deck-older")) return older;
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => aggregate({ average: 4, count: 2 }),
        });
      })
    );

    const { rerender } = renderWithIntl(
      <DeckRatingPanel deckId="deck-older" isOwner={false} isSignedIn={false} />
    );
    rerender(
      <DeckRatingPanel deckId="deck-newer" isOwner={false} isSignedIn={false} />
    );

    expect(await screen.findByText(/2 ratings/i)).toBeInTheDocument();

    await act(async () => {
      resolveOlder({
        ok: true,
        status: 200,
        json: async () => aggregate({ average: 1, count: 12 }),
      });
    });

    expect(screen.getByText(/2 ratings/i)).toBeInTheDocument();
    expect(screen.queryByText(/12 ratings/i)).not.toBeInTheDocument();
  });

  it("tells the owner they cannot rate their own deck and hides the input", async () => {
    mockFetch(aggregate({ average: 4, count: 2 }));
    renderWithIntl(<DeckRatingPanel {...defaultProps} isOwner />);

    expect(
      await screen.findByText(/cannot rate your own deck/i)
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /rate 5 stars/i })
    ).not.toBeInTheDocument();
  });

  it("prompts anonymous viewers to sign in and hides the input", async () => {
    mockFetch(aggregate({ average: 4, count: 2 }));
    renderWithIntl(<DeckRatingPanel {...defaultProps} isSignedIn={false} />);

    expect(await screen.findByText(/sign in to rate/i)).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /rate 5 stars/i })
    ).not.toBeInTheDocument();
  });

  it("submits a written review with title and body", async () => {
    const fetchMock = mockFetch(aggregate({ viewerRating: 5 }));
    const user = userEvent.setup();
    renderWithIntl(<DeckRatingPanel {...defaultProps} />);

    await user.click(
      await screen.findByRole("button", { name: /write a review/i })
    );
    await user.type(screen.getByLabelText(/title/i), "Solid build");
    await user.type(screen.getByLabelText(/^review$/i), "Great ramp package");
    await user.click(screen.getByRole("button", { name: /post review/i }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/community/decks/deck-1/ratings",
        expect.objectContaining({
          method: "POST",
          body: JSON.stringify({
            rating: 5,
            title: "Solid build",
            body: "Great ramp package",
          }),
        })
      );
    });
  });

  it("renders existing reviews with their author", async () => {
    // The route sends the whole rating row; the contract names only what the
    // list renders, and its guard lets the other fields through.
    const review = {
      id: "r-1",
      userId: "u-2",
      deckId: "deck-1",
      rating: 5,
      title: "Excellent",
      body: "Very tuned",
      helpfulCount: 0,
      createdAt: "2026-08-01T00:00:00.000Z",
      author: { name: "Voter", username: "voter", image: null },
      isHidden: false,
    };
    mockFetch(aggregate({ average: 5, count: 1, reviews: [review] }));
    renderWithIntl(<DeckRatingPanel {...defaultProps} />);

    expect(await screen.findByText("Excellent")).toBeInTheDocument();
    expect(screen.getByText("Very tuned")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Voter" })).toBeInTheDocument();
  });

  it("warns when saving a rating fails", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation((_url: string, init?: RequestInit) => {
        if (!init?.method || init.method === "GET") {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => aggregate(),
          });
        }
        return Promise.resolve({
          ok: false,
          status: 500,
          json: async () => ({ error: "Failed to save rating" }),
        });
      })
    );
    const user = userEvent.setup();
    renderWithIntl(<DeckRatingPanel {...defaultProps} />);

    await user.click(
      await screen.findByRole("button", { name: /rate 5 stars/i })
    );

    expect(
      await screen.findByText(/could not save your rating/i)
    ).toBeInTheDocument();
  });

  // I-38 requirement 5.3: the route refuses a player who rates too fast.
  it("says a review came too fast, and keeps what the player wrote", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string, init?: RequestInit) =>
        init?.method === "POST"
          ? Response.json({ error: "Too many ratings" }, { status: 429 })
          : Response.json(aggregate())
      )
    );
    const user = userEvent.setup();
    renderWithIntl(<DeckRatingPanel {...defaultProps} />);
    await user.click(
      await screen.findByRole("button", { name: "Write a review" })
    );
    await user.type(screen.getByLabelText("Title"), "Solid");
    await user.type(screen.getByLabelText("Review"), "Runs well");

    await user.click(screen.getByRole("button", { name: "Post review" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Too many actions in a short time. Wait a minute, then try again."
    );
    expect(screen.getByLabelText("Review")).toHaveValue("Runs well");
  });

  /**
   * The panel body renders only when `data` is set, so a swallowed read left
   * the section showing its title and nothing else — indistinguishable from a
   * deck with no ratings, and with no way back.
   */
  describe("when the aggregate cannot be read", () => {
    it("stops waiting for a stalled request and offers a retry", async () => {
      vi.useFakeTimers();
      vi.spyOn(AbortSignal, "timeout").mockImplementation((milliseconds) => {
        const controller = new AbortController();
        setTimeout(() => controller.abort(), milliseconds);
        return controller.signal;
      });
      vi.stubGlobal(
        "fetch",
        vi.fn().mockImplementation(
          (_url: string, init?: RequestInit) =>
            new Promise((_resolve, reject) => {
              init?.signal?.addEventListener("abort", () =>
                reject(new DOMException("", "AbortError"))
              );
            })
        )
      );

      renderWithIntl(<DeckRatingPanel {...defaultProps} />);
      await act(async () => vi.advanceTimersByTimeAsync(15_000));

      expect(
        screen.getByText(/ratings could not be loaded/i)
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: /try again/i })
      ).toBeInTheDocument();
    });

    it("says so instead of sitting on an empty panel, when the API errors", async () => {
      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue({
          ok: false,
          status: 500,
          json: async () => ({ error: "Failed to fetch ratings" }),
        })
      );
      renderWithIntl(<DeckRatingPanel {...defaultProps} />);

      expect(
        await screen.findByText(/ratings could not be loaded/i)
      ).toBeInTheDocument();
      expect(screen.queryByText(/no ratings yet/i)).not.toBeInTheDocument();
    });

    it("says so when the request throws outright", async () => {
      vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
      renderWithIntl(<DeckRatingPanel {...defaultProps} />);

      expect(
        await screen.findByText(/ratings could not be loaded/i)
      ).toBeInTheDocument();
    });

    it("offers a retry that recovers the panel", async () => {
      const user = userEvent.setup();
      const fetchMock = vi
        .fn()
        .mockResolvedValueOnce({
          ok: false,
          status: 500,
          json: async () => ({ error: "Failed to fetch ratings" }),
        })
        .mockResolvedValue({
          ok: true,
          status: 200,
          json: async () => aggregate({ average: 4, count: 2 }),
        });
      vi.stubGlobal("fetch", fetchMock);

      renderWithIntl(<DeckRatingPanel {...defaultProps} />);
      await screen.findByText(/ratings could not be loaded/i);

      await user.click(screen.getByRole("button", { name: /try again/i }));

      expect(await screen.findByText(/2 ratings/i)).toBeInTheDocument();
      expect(
        screen.queryByText(/ratings could not be loaded/i)
      ).not.toBeInTheDocument();
    });
  });
});
