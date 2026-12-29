/**
 * Where a public item is reported from: each place names its own item, and
 * hides the button from the item's author wherever it knows them (I-38
 * requirement 2.1).
 *
 * Sociable: the real views and the real dialog; MSW answers the routes and
 * keeps the item each report names.
 */
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import type { ReactElement } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { GiftPageView } from "@/components/collection/wanted/gifts/GiftPageView";
import { CardPackageLibrary } from "@/components/deck/CardPackageLibrary";
import { ShareDeckView } from "@/components/deck/ShareDeckView";
import { PublicProfileView } from "@/components/profile/PublicProfileView";
import type { DeckCommentThread } from "@/lib/community/comments";
import { isRecord } from "@/lib/guards";
import { setupMsw } from "@/test/msw";
import { renderWithProviders } from "@/test/render";
import { CommentThreadItem } from "./CommentThreadItem";
import { ReviewList } from "./ReviewList";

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

const reported: unknown[] = [];

setupMsw(
  http.post("*/api/reports", async ({ request }) => {
    const body = await request.json();
    reported.push(isRecord(body) ? body.target : body);
    return HttpResponse.json({ status: "pending", reference: "R-1" });
  }),
  http.get("*/api/community/card-packages", () =>
    HttpResponse.json([
      {
        id: "package-1",
        name: "Ramp",
        description: "",
        category: "interaction",
        author: { username: "ben", name: null },
        cards: [],
      },
    ])
  )
);

beforeEach(() => {
  reported.length = 0;
});

const AUTHOR = { name: "Ben", username: "ben", image: null };

function aComment(
  id: string,
  overrides: Partial<DeckCommentThread> = {}
): DeckCommentThread {
  return {
    id,
    deckId: "deck-1",
    parentId: null,
    body: `Words of ${id}`,
    createdAt: "2026-12-26T10:00:00.000Z",
    updatedAt: "2026-12-26T10:00:00.000Z",
    author: AUTHOR,
    isAuthor: false,
    isHidden: false,
    isDeckOwner: false,
    replies: [],
    ...overrides,
  };
}

function thread(comment: DeckCommentThread): ReactElement {
  const done = async () => null;
  return (
    <ul>
      <CommentThreadItem
        comment={comment}
        isSignedIn
        viewerOwnsDeck={false}
        actions={{ onReply: done, onEdit: done, onDelete: done }}
        focusAfterDelete={() => null}
      />
    </ul>
  );
}

const PROFILE = {
  id: "user-1",
  name: "Ben",
  username: "ben",
  image: null,
  createdAt: "2026-08-23T12:00:00Z",
  decks: [],
  followerCount: 0,
  followingCount: 0,
  isFollowing: false,
  isHidden: false,
  badges: [],
};

const SHARED_DECK = {
  id: "deck-1",
  name: "Superfriends",
  format: "commander",
  targetBracket: 3,
  budget: null,
  cards: [],
};

describe("a report names the item it stands beside", () => {
  it.each<[string, ReactElement, string, unknown]>([
    [
      "a comment",
      thread(aComment("comment-1")),
      "Report comment",
      { type: "comment", id: "comment-1" },
    ],
    [
      "a reply, under the player's own comment",
      thread(
        aComment("comment-1", {
          isAuthor: true,
          replies: [aComment("reply-1")],
        })
      ),
      "Report comment",
      { type: "comment", id: "reply-1" },
    ],
    [
      "a review",
      <ReviewList
        key="review"
        reviews={[
          {
            id: "review-1",
            rating: 1,
            title: "Bad",
            body: "",
            author: AUTHOR,
            isHidden: false,
          },
        ]}
      />,
      "Report review",
      { type: "review", id: "review-1" },
    ],
    [
      "a player",
      <PublicProfileView key="profile" profile={PROFILE} viewer="visitor" />,
      "Report player",
      { type: "profile", id: "user-1" },
    ],
    [
      "a public package",
      <CardPackageLibrary
        key="package"
        deckId="deck-1"
        refreshKey={0}
        scope="library"
        onCreate={vi.fn()}
      />,
      "Report package",
      { type: "package", id: "package-1" },
    ],
    [
      "a shared deck, by its link",
      <ShareDeckView key="share" deck={SHARED_DECK} token="live-token" />,
      "Report deck",
      { type: "shareLink", id: "live-token" },
    ],
    [
      "a wishlist, by its link",
      <GiftPageView
        key="wishlist"
        token="gift-token"
        page={{
          gifts: [],
          total: 0,
          page: 1,
          pageCount: 1,
          showPrices: true,
        }}
      />,
      "Report wishlist",
      { type: "wishlist", id: "gift-token" },
    ],
  ])("%s", async (_place, view, name, target) => {
    const user = userEvent.setup();
    renderWithProviders(view);

    await user.click(await screen.findByRole("button", { name }));
    const dialog = await screen.findByRole("dialog");
    await user.selectOptions(within(dialog).getByRole("combobox"), "Spam");
    await user.type(within(dialog).getByRole("textbox"), "An advert.");
    await user.click(within(dialog).getByRole("checkbox"));
    await user.click(
      within(dialog).getByRole("button", { name: "Submit report" })
    );

    await screen.findByText("Your reference: R-1");
    expect(reported).toEqual([target]);
  });
});

describe("the author is not offered to report themselves", () => {
  it.each<[string, ReactElement, string]>([
    [
      "their comment",
      thread(aComment("comment-1", { isAuthor: true })),
      "Words of comment-1",
    ],
    [
      "their profile",
      <PublicProfileView key="profile" profile={PROFILE} viewer="owner" />,
      "Ben",
    ],
    [
      "their packages",
      <CardPackageLibrary
        key="package"
        deckId="deck-1"
        refreshKey={0}
        scope="mine"
        onCreate={vi.fn()}
      />,
      "Ramp",
    ],
  ])("%s", async (_place, view, shown) => {
    renderWithProviders(view);

    await screen.findByText(shown);
    expect(screen.queryByRole("button", { name: /^Report/ })).toBeNull();
  });
});
