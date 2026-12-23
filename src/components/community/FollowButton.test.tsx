import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithIntl } from "@/test/render-with-intl";
import { FollowButton } from "./FollowButton";

const defaultProps = {
  username: "kael",
  initialFollowing: false,
  initialFollowerCount: 4,
  viewer: "player",
} as const;

function mockFetch(response: unknown, ok = true) {
  const fetchMock = vi.fn().mockResolvedValue({
    ok,
    status: ok ? 200 : 500,
    json: async () => response,
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("FollowButton", () => {
  it("shows a sign-in prompt instead of the button for anonymous viewers", () => {
    renderWithIntl(<FollowButton {...defaultProps} viewer="visitor" />);

    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(screen.getByText(/sign in to follow/i)).toBeInTheDocument();
    expect(screen.getByText(/4 followers/i)).toBeInTheDocument();
  });

  // A player's own profile told them to sign in, though they were.
  it("shows the owner of the profile their followers alone, with neither a button nor a sign-in prompt", () => {
    renderWithIntl(<FollowButton {...defaultProps} viewer="owner" />);

    expect(screen.getByText("4 followers")).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(screen.queryByText(/sign in/i)).not.toBeInTheDocument();
  });

  it("renders the follow action with the current follower count", () => {
    renderWithIntl(<FollowButton {...defaultProps} />);

    expect(screen.getByRole("button", { name: /follow/i })).toBeInTheDocument();
    expect(screen.getByText(/4 followers/i)).toBeInTheDocument();
  });

  it("POSTs and reflects the server count when following", async () => {
    const fetchMock = mockFetch({ following: true, followerCount: 5 });
    const user = userEvent.setup();
    renderWithIntl(<FollowButton {...defaultProps} />);

    await user.click(screen.getByRole("button", { name: /follow/i }));

    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: /following/i })
      ).toBeInTheDocument();
    });
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/community/users/kael/follow",
      expect.objectContaining({ method: "POST" })
    );
    expect(screen.getByText(/5 followers/i)).toBeInTheDocument();
  });

  it("DELETEs when unfollowing", async () => {
    const fetchMock = mockFetch({ following: false, followerCount: 3 });
    const user = userEvent.setup();
    renderWithIntl(<FollowButton {...defaultProps} initialFollowing />);

    await user.click(screen.getByRole("button", { name: /following/i }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/community/users/kael/follow",
        expect.objectContaining({ method: "DELETE" })
      );
    });
    expect(screen.getByText(/3 followers/i)).toBeInTheDocument();
  });

  it("rolls back the optimistic update and warns when the request fails", async () => {
    mockFetch({}, false);
    const user = userEvent.setup();
    renderWithIntl(<FollowButton {...defaultProps} />);

    await user.click(screen.getByRole("button", { name: /follow/i }));

    await waitFor(() => {
      expect(screen.getByText(/could not update follow/i)).toBeInTheDocument();
    });
    expect(
      screen.getByRole("button", { name: /^follow$/i })
    ).toBeInTheDocument();
    expect(screen.getByText(/4 followers/i)).toBeInTheDocument();
  });

  it("encodes the username in the request URL", async () => {
    const fetchMock = mockFetch({ following: true, followerCount: 1 });
    const user = userEvent.setup();
    renderWithIntl(<FollowButton {...defaultProps} username="a b" />);

    await user.click(screen.getByRole("button", { name: /follow/i }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/community/users/a%20b/follow",
        expect.anything()
      );
    });
  });
});

// The French profile catalog repeated the English follow strings verbatim.
describe("FollowButton in French", () => {
  function renderFrench(ui: React.ReactElement) {
    return renderWithIntl(ui, { locale: "fr" });
  }

  it("prompts an anonymous viewer to sign in", () => {
    renderFrench(<FollowButton {...defaultProps} viewer="visitor" />);

    expect(
      screen.getByText("4 abonnés · Connectez-vous pour suivre")
    ).toBeInTheDocument();
  });

  it("offers to follow and counts a single follower in the singular", () => {
    renderFrench(<FollowButton {...defaultProps} initialFollowerCount={1} />);

    expect(screen.getByRole("button", { name: "Suivre" })).toBeInTheDocument();
    expect(screen.getByText("1 abonné")).toBeInTheDocument();
  });

  it("reports a failed update", async () => {
    mockFetch({}, false);
    renderFrench(<FollowButton {...defaultProps} />);

    await userEvent.click(screen.getByRole("button", { name: "Suivre" }));

    expect(
      await screen.findByText(
        "Impossible de mettre à jour l’abonnement. Réessayez."
      )
    ).toBeInTheDocument();
  });

  // I-38 requirement 5.3: the route refuses a player who follows too fast.
  it("says the follows come too fast, and rolls the button back", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          Response.json({ error: "Too many follows" }, { status: 429 })
        )
    );
    renderFrench(<FollowButton {...defaultProps} />);

    await userEvent.click(screen.getByRole("button", { name: "Suivre" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Trop d’actions en peu de temps. Attendez une minute, puis réessayez."
    );
    expect(screen.getByRole("button", { name: "Suivre" })).toBeInTheDocument();
  });
});
