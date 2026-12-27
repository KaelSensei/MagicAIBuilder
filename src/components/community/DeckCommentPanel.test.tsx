/**
 * The comment panel of a public deck against MSW-served comment routes: what a
 * reader and a signed-in player see, which writes the panel sends, and how it
 * shows a stream it could not read. Every request the routes receive is
 * recorded, so a test asserts what was sent without spying on `fetch`.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  act,
  fireEvent,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { delay, http, HttpResponse } from "msw";
import { z } from "zod";
import type { DeckComment, DeckCommentThread } from "@/lib/community/comments";
import { COMMUNITY_READ_TIMEOUT_MS } from "@/lib/community/community-client";
import { setupMsw } from "@/test/msw";
import { renderWithProviders, type TestLocale } from "@/test/render";

vi.mock(
  import("@/i18n/navigation"),
  () => import("@/test/i18n-navigation-stub")
);

import { DeckCommentPanel } from "./DeckCommentPanel";

const COMMENTS_ROUTE = "/api/community/decks/:deckId/comments";
const COMMENT_ROUTE = "/api/community/decks/:deckId/comments/:commentId";
/** The comment stream of the deck most tests render. */
const DECK_COMMENTS = "/api/community/decks/deck-1/comments";

function thread(overrides: Partial<DeckCommentThread> = {}): DeckCommentThread {
  return {
    id: "c1",
    deckId: "deck-1",
    parentId: null,
    body: "Why no Cyclonic Rift?",
    createdAt: "2026-08-18T10:00:00.000Z",
    updatedAt: "2026-08-18T10:00:00.000Z",
    author: { name: "Ana", username: "ana", image: null },
    isDeckOwner: false,
    isAuthor: false,
    isHidden: false,
    replies: [],
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// The comment routes, as MSW serves them
// ---------------------------------------------------------------------------

/** One request as a comment route received it. */
interface SentRequest {
  readonly method: string;
  readonly path: string;
  /** The parsed JSON body, or null when the request carried none. */
  readonly body: unknown;
}

const server = setupMsw();
let sent: SentRequest[] = [];

async function record(request: Request): Promise<void> {
  const text = await request.clone().text();
  sent.push({
    method: request.method,
    path: new URL(request.url).pathname,
    body: text === "" ? null : JSON.parse(text),
  });
}

/** Every request the routes received, in order, as `METHOD path`. */
function sentRoutes(): readonly string[] {
  return sent.map(({ method, path }) => `${method} ${path}`);
}

/** The writes the routes received, in order. */
function sentWrites(): readonly SentRequest[] {
  return sent.filter((request) => request.method !== "GET");
}

/** The body the post route accepts (`CommentRequest`). */
const CommentRequestBody = z.object({
  body: z.string(),
  parentId: z.string().optional(),
});

/** The signed-in player who posts in these tests. */
const VIEWER = { name: "Ben", username: "ben", image: null };

/**
 * The comment the post route saves and answers with 201: the request's body
 * and parent, a fresh id, the viewer as its author (`toDeckComment`).
 */
function savedComment(
  deckId: string,
  request: z.infer<typeof CommentRequestBody>
): DeckComment {
  return {
    id: `saved-${sent.length}`,
    deckId,
    parentId: request.parentId ?? null,
    body: request.body,
    createdAt: "2026-08-19T09:00:00.000Z",
    updatedAt: "2026-08-19T09:00:00.000Z",
    author: VIEWER,
    isDeckOwner: false,
    isAuthor: true,
    isHidden: false,
  };
}

/** `threads` with `comment` placed as the stream serves it: a top-level comment first, a reply last under its parent. */
function withComment(
  threads: readonly DeckCommentThread[],
  comment: DeckComment
): readonly DeckCommentThread[] {
  const saved: DeckCommentThread = { ...comment, replies: [] };
  if (comment.parentId === null) return [saved, ...threads];
  return threads.map((parent) =>
    parent.id === comment.parentId
      ? { ...parent, replies: [...parent.replies, saved] }
      : { ...parent, replies: withComment(parent.replies, comment) }
  );
}

/** How many comments `threads` hold, replies included, as the route counts them. */
function countComments(threads: readonly DeckCommentThread[]): number {
  return threads.reduce(
    (total, parent) => total + 1 + countComments(parent.replies),
    0
  );
}

/**
 * The routes serving `threads` as the stream of every deck. A posted comment
 * is saved into the stream, so the next read serves it, as the real route
 * does; a delete is accepted.
 */
function serveStream(threads: readonly DeckCommentThread[]) {
  let stream = threads;
  server.use(
    http.get(COMMENTS_ROUTE, async ({ request }) => {
      await record(request);
      return HttpResponse.json({
        comments: stream,
        count: countComments(stream),
      });
    }),
    http.post<{ deckId: string }>(
      COMMENTS_ROUTE,
      async ({ request, params }) => {
        await record(request);
        const body = CommentRequestBody.parse(await request.json());
        const comment = savedComment(params.deckId, body);
        stream = withComment(stream, comment);
        return HttpResponse.json(comment, { status: 201 });
      }
    ),
    http.delete(COMMENT_ROUTE, async ({ request, params }) => {
      await record(request);
      stream = stream.filter((comment) => comment.id !== params.commentId);
      return HttpResponse.json({ deleted: true });
    })
  );
}

beforeEach(() => {
  sent = [];
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function renderPanel(
  props: {
    readonly isOwner?: boolean;
    readonly isSignedIn?: boolean;
    readonly locale?: TestLocale;
  } = {}
) {
  return renderWithProviders(
    <DeckCommentPanel
      deckId="deck-1"
      isOwner={props.isOwner ?? false}
      isSignedIn={props.isSignedIn ?? false}
    />,
    { locale: props.locale }
  );
}

describe("DeckCommentPanel", () => {
  it("renders the stream with count, author and body", async () => {
    serveStream([thread()]);
    renderPanel();

    expect(await screen.findByText("Why no Cyclonic Rift?")).toBeTruthy();
    expect(screen.getByText("1 comment")).toBeTruthy();
    expect(screen.getByText("Ana")).toBeTruthy();
  });

  it("badges the deck author's comments", async () => {
    serveStream([thread({ isDeckOwner: true })]);
    renderPanel();

    expect(await screen.findByText("Deck author")).toBeTruthy();
  });

  it("nests replies under their parent", async () => {
    serveStream([
      thread({
        replies: [
          thread({
            id: "c2",
            parentId: "c1",
            body: "Budget cut.",
            isDeckOwner: true,
          }),
        ],
      }),
    ]);
    renderPanel();

    expect(await screen.findByText("Budget cut.")).toBeTruthy();
  });

  it("asks anonymous viewers to sign in instead of showing the form", async () => {
    serveStream([]);
    renderPanel();

    expect(await screen.findByText(/sign in to join/i)).toBeTruthy();
    expect(screen.queryByRole("button", { name: /post/i })).toBeNull();
  });

  it("posts a comment and shows it once the stream has reloaded", async () => {
    serveStream([thread()]);
    renderPanel({ isSignedIn: true });

    const textarea = await screen.findByPlaceholderText(/ask a question/i);
    fireEvent.change(textarea, { target: { value: "Nice curve!" } });
    fireEvent.click(screen.getByRole("button", { name: /post/i }));

    const stream = screen.getByRole("list");
    expect(await within(stream).findByText("Nice curve!")).toBeInTheDocument();
    expect(screen.getByText("2 comments")).toBeInTheDocument();
    expect(sentRoutes()).toEqual([
      `GET ${DECK_COMMENTS}`,
      `POST ${DECK_COMMENTS}`,
      `GET ${DECK_COMMENTS}`,
    ]);
    expect(sentWrites()).toEqual([
      { method: "POST", path: DECK_COMMENTS, body: { body: "Nice curve!" } },
    ]);
  });

  // WCAG 2.2 SC 1.3.1 and 4.1.2: a placeholder is not a label, so the
  // comment box carries its own name from the catalogue.
  it("names the comment box for a screen reader", async () => {
    serveStream([]);
    renderPanel({ isSignedIn: true });

    expect(
      await screen.findByRole("textbox", { name: "Your comment" })
    ).toHaveAttribute("placeholder", "Ask a question or share a thought…");
  });

  it("names the comment box in French", async () => {
    serveStream([]);
    renderPanel({ isSignedIn: true, locale: "fr" });

    expect(
      await screen.findByRole("textbox", { name: "Votre commentaire" })
    ).toBeInTheDocument();
  });

  it("offers edit and delete only on the viewer's own comments", async () => {
    serveStream([
      thread({ isAuthor: true }),
      thread({ id: "c2", body: "Not mine." }),
    ]);
    renderPanel({ isSignedIn: true });

    await screen.findByText("Not mine.");
    expect(screen.getAllByRole("button", { name: /edit/i })).toHaveLength(1);
    expect(screen.getAllByRole("button", { name: /delete/i })).toHaveLength(1);
  });

  it("lets the deck owner delete anyone's comment", async () => {
    serveStream([thread()]);
    renderPanel({ isOwner: true, isSignedIn: true });

    await screen.findByText("Why no Cyclonic Rift?");
    expect(screen.getAllByRole("button", { name: /delete/i })).toHaveLength(1);
    expect(screen.queryByRole("button", { name: /edit/i })).toBeNull();
  });

  it("sends a reply with the parent id and shows it under its parent once the stream has reloaded", async () => {
    serveStream([thread()]);
    renderPanel({ isSignedIn: true });

    fireEvent.click(await screen.findByRole("button", { name: /reply/i }));
    const forms = screen.getAllByPlaceholderText(/ask a question/i);
    fireEvent.change(forms[forms.length - 1], { target: { value: "Budget." } });
    const replySubmits = screen.getAllByRole("button", { name: /reply/i });
    fireEvent.click(replySubmits[replySubmits.length - 1]);

    const [parent] = screen.getAllByRole("listitem");
    const replies = await within(parent).findByRole("list");
    expect(within(replies).getByText("Budget.")).toBeInTheDocument();
    expect(sentRoutes()).toEqual([
      `GET ${DECK_COMMENTS}`,
      `POST ${DECK_COMMENTS}`,
      `GET ${DECK_COMMENTS}`,
    ]);
    expect(sentWrites()).toEqual([
      {
        method: "POST",
        path: DECK_COMMENTS,
        body: { body: "Budget.", parentId: "c1" },
      },
    ]);
  });

  it("keeps the newer deck's comments when an older request resolves last", async () => {
    let releaseOlder: () => void = () => undefined;
    const olderReleased = new Promise<void>((resolve) => {
      releaseOlder = resolve;
    });
    server.use(
      http.get(COMMENTS_ROUTE, async ({ params }) => {
        if (params.deckId === "deck-older") {
          await olderReleased;
          return HttpResponse.json({
            comments: [thread({ id: "old", body: "Stale deck comment." })],
            count: 1,
          });
        }
        return HttpResponse.json({
          comments: [thread({ id: "new", body: "Newer deck comment." })],
          count: 1,
        });
      })
    );

    const { rerender } = renderWithProviders(
      <DeckCommentPanel
        deckId="deck-older"
        isOwner={false}
        isSignedIn={false}
      />
    );
    rerender(
      <DeckCommentPanel
        deckId="deck-newer"
        isOwner={false}
        isSignedIn={false}
      />
    );

    expect(await screen.findByText("Newer deck comment.")).toBeInTheDocument();

    // The older answer has had every chance to land before the checks below.
    await act(async () => {
      releaseOlder();
      await delay(50);
    });

    expect(screen.getByText("Newer deck comment.")).toBeInTheDocument();
    expect(screen.queryByText("Stale deck comment.")).not.toBeInTheDocument();
  });

  it("flips the top-level order with the sort toggle", async () => {
    // The API serves newest first; the toggle only reverses the top level.
    serveStream([
      thread({ id: "new", body: "Newest comment." }),
      thread({
        id: "old",
        body: "Oldest comment.",
        createdAt: "2026-08-17T10:00:00.000Z",
      }),
    ]);
    renderPanel();

    await screen.findByText("Newest comment.");
    const bodies = () =>
      screen.getAllByText(/comment\./i).map((el) => el.textContent);
    expect(bodies()).toEqual(["Newest comment.", "Oldest comment."]);

    fireEvent.click(screen.getByRole("button", { name: /newest first/i }));

    expect(bodies()).toEqual(["Oldest comment.", "Newest comment."]);
    expect(screen.getByRole("button", { name: /oldest first/i })).toBeTruthy();
  });

  it("deletes after confirmation", async () => {
    serveStream([thread({ isAuthor: true })]);
    renderPanel({ isSignedIn: true });

    fireEvent.click(await screen.findByRole("button", { name: /delete/i }));
    const dialog = await screen.findByRole("dialog", {
      name: "Delete this comment?",
    });
    expect(dialog).toHaveTextContent("Why no Cyclonic Rift?");
    expect(dialog).toHaveTextContent("This cannot be undone.");
    expect(dialog).not.toHaveTextContent("replies");
    expect(sentWrites()).toEqual([]);
    fireEvent.click(within(dialog).getByRole("button", { name: "Delete" }));

    await waitFor(() =>
      expect(sentWrites()).toEqual([
        {
          method: "DELETE",
          path: "/api/community/decks/deck-1/comments/c1",
          body: null,
        },
      ])
    );
    // The comment left with its button: focus goes to the panel's title.
    await waitFor(() =>
      expect(screen.getByRole("heading", { name: "Comments" })).toHaveFocus()
    );
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("says in French that the replies go too, and Cancel keeps the comment", async () => {
    serveStream([
      thread({
        isAuthor: true,
        replies: [thread({ id: "c2", parentId: "c1", body: "Budget." })],
      }),
    ]);
    renderPanel({ isSignedIn: true, locale: "fr" });

    fireEvent.click(await screen.findByRole("button", { name: "Supprimer" }));
    const dialog = screen.getByRole("dialog", {
      name: "Supprimer ce commentaire ?",
    });
    expect(dialog).toHaveTextContent(
      "Ses réponses sont supprimées avec lui. Cette action est irréversible."
    );
    fireEvent.click(within(dialog).getByRole("button", { name: "Annuler" }));

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByText("Why no Cyclonic Rift?")).toBeInTheDocument();
    expect(sentWrites()).toEqual([]);
  });

  /** I-38 requirement 5.3: the comment routes refuse a player who writes too fast. */
  describe("when the comments come too fast", () => {
    const TOO_FAST =
      "Too many actions in a short time. Wait a minute, then try again.";

    /** The stream, with every write answered by `status`. */
    function refuseWrites(threads: readonly DeckCommentThread[], status = 429) {
      serveStream(threads);
      const refuse = () =>
        HttpResponse.json(
          { error: "Too many requests" },
          { status, headers: { "Retry-After": "42" } }
        );
      server.use(
        http.post(COMMENTS_ROUTE, refuse),
        http.patch(COMMENT_ROUTE, refuse),
        http.delete(COMMENT_ROUTE, refuse)
      );
    }

    it("says so and keeps the comment the player typed", async () => {
      refuseWrites([]);
      renderPanel({ isSignedIn: true });
      const box = await screen.findByRole("textbox", { name: "Your comment" });

      fireEvent.change(box, { target: { value: "Nice curve!" } });
      fireEvent.click(screen.getByRole("button", { name: "Post" }));

      expect(await screen.findByRole("alert")).toHaveTextContent(TOO_FAST);
      expect(box).toHaveValue("Nice curve!");
      expect(box).toBeEnabled();
    });

    it("says so in French", async () => {
      refuseWrites([]);
      renderPanel({ isSignedIn: true, locale: "fr" });

      fireEvent.change(
        await screen.findByRole("textbox", { name: "Votre commentaire" }),
        { target: { value: "Belle courbe" } }
      );
      fireEvent.click(screen.getByRole("button", { name: "Publier" }));

      expect(await screen.findByRole("alert")).toHaveTextContent(
        "Trop d’actions en peu de temps. Attendez une minute, puis réessayez."
      );
    });

    it("says so beside the reply it refused, and keeps the reply", async () => {
      refuseWrites([thread()]);
      renderPanel({ isSignedIn: true });

      fireEvent.click(await screen.findByRole("button", { name: "Reply" }));
      const item = within(screen.getByRole("listitem"));
      const box = item.getByRole("textbox", { name: "Your comment" });
      fireEvent.change(box, { target: { value: "Budget." } });
      fireEvent.click(item.getByRole("button", { name: "Reply" }));

      expect(await item.findByRole("alert")).toHaveTextContent(TOO_FAST);
      expect(box).toHaveValue("Budget.");
      expect(screen.getAllByRole("alert")).toHaveLength(1);
    });

    it.each([
      [500, "Something went wrong. Try again."],
      [429, TOO_FAST],
    ])(
      "says why a comment was not deleted (%i), in the dialog that asked",
      async (status, text) => {
        refuseWrites([thread({ isAuthor: true })], status);
        renderPanel({ isSignedIn: true });

        fireEvent.click(await screen.findByRole("button", { name: "Delete" }));
        const dialog = within(await screen.findByRole("dialog"));
        fireEvent.click(dialog.getByRole("button", { name: "Delete" }));

        expect(await dialog.findByRole("alert")).toHaveTextContent(text);
        expect(screen.getAllByRole("alert", { hidden: true })).toHaveLength(1);
      }
    );

    it("empties the box once the comment is posted", async () => {
      serveStream([]);
      renderPanel({ isSignedIn: true });
      const box = await screen.findByRole("textbox", { name: "Your comment" });

      fireEvent.change(box, { target: { value: "Nice curve!" } });
      fireEvent.click(screen.getByRole("button", { name: "Post" }));

      await waitFor(() => expect(box).toHaveValue(""));
      expect(screen.queryByRole("alert")).toBeNull();
    });
  });

  /**
   * Every part of the body is gated on `data`, so a swallowed read left the
   * panel showing its header alone — identical to a deck nobody had commented
   * on, with no way to retry.
   */
  describe("when the stream cannot be read", () => {
    /**
     * Replaces the client's read timeout with a signal the route fires once
     * the request has arrived, then never answers: the test neither waits
     * 15 seconds nor races a short timer. `vi.restoreAllMocks` undoes it.
     */
    it("stops waiting for a stalled request and offers a retry", async () => {
      const readTimeout = new AbortController();
      const timeout = vi
        .spyOn(AbortSignal, "timeout")
        .mockReturnValue(readTimeout.signal);
      server.use(
        http.get(COMMENTS_ROUTE, async () => {
          readTimeout.abort(
            new DOMException(
              "The operation was aborted due to timeout",
              "TimeoutError"
            )
          );
          await delay("infinite");
        })
      );

      renderPanel();

      expect(
        await screen.findByText(/comments could not be loaded/i)
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: /try again/i })
      ).toBeInTheDocument();
      expect(timeout).toHaveBeenCalledWith(COMMUNITY_READ_TIMEOUT_MS);
    });

    it("says so instead of looking like an empty stream, when the API errors", async () => {
      server.use(
        http.get(COMMENTS_ROUTE, () => HttpResponse.json({}, { status: 500 }))
      );
      renderPanel();

      expect(
        await screen.findByText(/comments could not be loaded/i)
      ).toBeInTheDocument();
      expect(screen.queryByText(/no comments yet/i)).not.toBeInTheDocument();
    });

    it("says so when the request throws outright", async () => {
      server.use(http.get(COMMENTS_ROUTE, () => HttpResponse.error()));
      renderPanel();

      expect(
        await screen.findByText(/comments could not be loaded/i)
      ).toBeInTheDocument();
    });

    it("offers a retry that recovers the stream", async () => {
      server.use(
        http.get(COMMENTS_ROUTE, () => HttpResponse.json({}, { status: 500 }), {
          once: true,
        }),
        http.get(COMMENTS_ROUTE, () =>
          HttpResponse.json({ comments: [thread()], count: 1 })
        )
      );

      renderPanel();
      await screen.findByText(/comments could not be loaded/i);

      fireEvent.click(screen.getByRole("button", { name: /try again/i }));

      expect(
        await screen.findByText("Why no Cyclonic Rift?")
      ).toBeInTheDocument();
      expect(
        screen.queryByText(/comments could not be loaded/i)
      ).not.toBeInTheDocument();
    });
  });
});

// The server's clock and the player's differ: a comment posted a moment ago
// could read "in 5 seconds".
describe("the age of a comment", () => {
  it("is never in the future", async () => {
    const posted = new Date(Date.now() + 5_000).toISOString();
    serveStream([thread({ createdAt: posted, updatedAt: posted })]);

    renderWithProviders(
      <DeckCommentPanel deckId="deck-1" isOwner={false} isSignedIn />
    );

    expect(await screen.findByText("just now")).toBeInTheDocument();
  });
});
