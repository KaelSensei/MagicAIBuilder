/**
 * What an author is told of a decision about their content: beside the item on
 * each page that shows it to them, and in Settings → Account (I-38 requirement
 * 3.3). MSW answers the route.
 */
import type { ReactElement } from "react";
import { screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it, vi } from "vitest";
import { CardPackageLibrary } from "@/components/deck/CardPackageLibrary";
import { PublicProfileView } from "@/components/profile/PublicProfileView";
import { ModerationDecisionsSection } from "@/components/settings/ModerationDecisionsSection";
import type { DecisionStatement } from "@/lib/community/moderation/decision-contract";
import { setupMsw } from "@/test/msw";
import { renderWithProviders } from "@/test/render";

// jsdom has no router; the shared deck's fork button asks for one.
vi.mock(import("next/navigation"), async (importOriginal) => ({
  ...(await importOriginal()),
  usePathname: () => "/",
  useRouter: () => ({
    bfcacheId: "test",
    back: vi.fn(),
    forward: vi.fn(),
    refresh: vi.fn(),
    push: vi.fn(),
    replace: vi.fn(),
    prefetch: vi.fn(),
  }),
}));
import { CommentThreadItem } from "./CommentThreadItem";
import { HiddenNotice } from "./HiddenNotice";
import { ReviewList } from "./ReviewList";

const STATEMENTS = "*/api/user/moderation-decisions";
const server = setupMsw(
  http.get("/api/community/card-packages", () =>
    HttpResponse.json([
      {
        id: "item-1",
        name: "Ramp",
        description: "",
        category: "interaction",
        author: { username: "ana", name: null },
        cards: [],
        isPublic: true,
        isHidden: true,
      },
    ])
  )
);

function aStatement(
  overrides: Partial<DecisionStatement> = {}
): DecisionStatement {
  return {
    id: "decision-1",
    target: { type: "comment", id: "item-1" },
    name: "Atraxa",
    action: "hide",
    origin: "report",
    ground: "rules",
    facts: "It is an advert.",
    decidedAt: "2026-12-27T10:00:00.000Z",
    isInForce: true,
    ...overrides,
  };
}

function serve(...statements: readonly DecisionStatement[]): void {
  server.use(http.get(STATEMENTS, () => HttpResponse.json({ statements })));
}

const AUTHOR = { name: "Ana", username: "ana", image: null };
const DATES = {
  createdAt: "2026-12-26T10:00:00.000Z",
  updatedAt: "2026-12-26T10:00:00.000Z",
};
const done = async () => null;

const PAGES: readonly [
  DecisionStatement["target"]["type"],
  string,
  ReactElement,
][] = [
  [
    "comment",
    "A moderator hid this comment. Only you can see it.",
    <ul key="comment">
      <CommentThreadItem
        comment={{
          ...DATES,
          id: "item-1",
          deckId: "deck-1",
          parentId: null,
          body: "Buy my cards",
          author: AUTHOR,
          isAuthor: true,
          isHidden: true,
          isDeckOwner: false,
          replies: [],
        }}
        isSignedIn
        viewerOwnsDeck={false}
        actions={{ onReply: done, onEdit: done, onDelete: done }}
        focusAfterDelete={() => null}
      />
    </ul>,
  ],
  [
    "review",
    "A moderator hid this review. Only you can see it.",
    <ReviewList
      key="review"
      reviews={[
        {
          id: "item-1",
          rating: 1,
          title: "Bad",
          body: "Words",
          author: AUTHOR,
          isHidden: true,
        },
      ]}
    />,
  ],
  [
    "profile",
    "A moderator hid your profile. Only you can see it.",
    <PublicProfileView
      key="profile"
      viewer="owner"
      profile={{
        ...AUTHOR,
        id: "item-1",
        createdAt: DATES.createdAt,
        decks: [],
        followerCount: 0,
        followingCount: 0,
        isFollowing: false,
        isHidden: true,
        badges: [],
      }}
    />,
  ],
  [
    "package",
    "A moderator hid this card package. Only you can see it.",
    <CardPackageLibrary
      key="package"
      deckId="deck-1"
      refreshKey={0}
      scope="mine"
      onCreate={vi.fn()}
    />,
  ],
];

describe("the notice beside a hidden item", () => {
  it.each(PAGES)(
    "marks a %s and gives the reasons",
    async (type, words, page) => {
      serve(
        // An older decision, since lifted, is not the reason it is hidden now.
        aStatement({
          id: "old",
          target: { type, id: "item-1" },
          facts: "Old.",
          isInForce: false,
        }),
        aStatement({ target: { type, id: "item-1" } })
      );
      renderWithProviders(page);

      const notice = await screen.findByRole("note");
      expect(notice).toHaveTextContent(words);
      expect(await screen.findByText("It is an advert.")).toBeInTheDocument();
      expect(notice).toHaveTextContent("Ground: against the site’s rules");
      expect(notice).toHaveTextContent(
        "Decided by a moderator on December 27, 2026, after a report."
      );
      expect(notice).not.toHaveTextContent("Old.");
      // Nobody can answer it or report it again.
      expect(
        screen.queryByRole("button", { name: /^(Reply|Report)/ })
      ).toBeNull();
    }
  );

  it("offers to read the reasons again after a failure", async () => {
    server.use(
      http.get(STATEMENTS, () => new HttpResponse(null, { status: 500 }))
    );
    renderWithProviders(<HiddenNotice target={{ type: "deck", id: "d" }} />);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "The reasons could not be loaded."
    );
    expect(screen.getByRole("button", { name: "Retry" })).toBeInTheDocument();
  });
});

describe("the decisions in Settings → Account", () => {
  it("lists each one with what became of the item", async () => {
    serve(
      aStatement({
        id: "3",
        action: "restore",
        ground: null,
        facts: "My mistake.",
        isInForce: false,
      }),
      aStatement({ id: "2", isInForce: false, origin: "ownReview" }),
      aStatement({ id: "1", name: null, facts: "Threats.", ground: "illegal" })
    );
    renderWithProviders(<ModerationDecisionsSection />);

    const lines = await screen.findAllByRole("listitem");
    expect(lines).toHaveLength(3);
    expect(lines[0]).toHaveTextContent("Atraxa");
    expect(lines[0]).toHaveTextContent("Comment · Restored");
    expect(lines[0]).toHaveTextContent("My mistake.");
    expect(lines[1]).toHaveTextContent("Hidden, then restored");
    expect(lines[1]).toHaveTextContent("on their own review");
    expect(lines[2]).toHaveTextContent("Deleted content");
    expect(lines[2]).toHaveTextContent("Hidden now");
    expect(lines[2]).toHaveTextContent("Ground: against the law");
  });

  it("shows nothing to a player no decision concerns", async () => {
    const read = vi.fn();
    server.use(
      http.get(STATEMENTS, () => {
        read();
        return HttpResponse.json({ statements: [] });
      })
    );
    const { container, queryClient } = renderWithProviders(
      <ModerationDecisionsSection />
    );

    await waitFor(() => {
      expect(read).toHaveBeenCalled();
      expect(queryClient.isFetching()).toBe(0);
    });
    expect(container).toBeEmptyDOMElement();
  });
});
