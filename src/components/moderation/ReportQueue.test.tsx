/**
 * The moderators' queue on screen: every kind of item, its duplicates
 * together, and the two decisions (I-38 slice 8). MSW answers the route.
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import {
  REPORT_REASONS,
  type CaseReport,
  type ReportCase,
  type ReportedItem,
  type ReportReason,
  type ReportTargetType,
} from "@/lib/community/reports/report-contract";
import { setupMsw } from "@/test/msw";
import { renderWithProviders } from "@/test/render";
import { ReportQueue } from "./ReportQueue";

const QUEUE = "*/api/moderation/reports";
const server = setupMsw();

const REPORT: CaseReport = {
  id: "report-1",
  reference: "R-1",
  reason: "spam",
  explanation: "An advert.",
  createdAt: "2026-12-26T10:00:00.000Z",
  reporter: "ben",
};

const ITEM: ReportedItem = {
  name: "Suspicious deck",
  text: null,
  author: "ana",
  authorLabel: "Ana (@ana)",
  path: "/deck/deck-1",
  isPublic: true,
  isHidden: false,
};

function aCase(
  type: ReportTargetType,
  item: Partial<ReportedItem> | null = {},
  overrides: Partial<ReportCase> = {}
): ReportCase {
  return {
    target: { type, id: `${type}-1` },
    item: item && { ...ITEM, ...item },
    isOwn: false,
    reportCount: 1,
    reports: [REPORT],
    ...overrides,
  };
}

/** Answers each read of the queue with the next list, the last one for good. */
function answerQueue(...answers: readonly (readonly ReportCase[])[]): void {
  let reads = 0;
  server.use(
    http.get(QUEUE, () => {
      const cases = answers[Math.min(reads, answers.length - 1)];
      reads += 1;
      return HttpResponse.json({ cases });
    })
  );
}

describe("the report queue", () => {
  it("leads to a wishlist, and says why it cannot be hidden from here", async () => {
    answerQueue([aCase("wishlist", { name: "", path: "/wishlist/token" })]);

    renderWithProviders(<ReportQueue />);

    expect(
      await screen.findByRole("link", { name: "A Commander player’s wishlist" })
    ).toHaveAttribute("href", "/wishlist/token");
    expect(screen.getByText(/^A wishlist cannot be hidden/)).toBeVisible();
    expect(screen.queryByRole("button", { name: "Hide" })).toBeNull();
    expect(screen.getByRole("button", { name: "Dismiss" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Mark reviewed" })).toBeVisible();
  });

  it("shows each kind of item with the way to it", async () => {
    answerQueue([
      aCase("deck"),
      aCase("comment", {
        name: "Atraxa",
        text: "Rude words",
        path: "/deck/deck-1#comment-comment-1",
      }),
      aCase("review", { name: "Krenko", path: "/deck/deck-2#review-review-1" }),
      aCase("profile", { name: "Ana", path: "/u/ana" }),
      aCase("shareLink", { name: "Shared deck", path: "/share/token" }),
      aCase("package", { name: "Ramp", path: null }),
    ]);

    renderWithProviders(<ReportQueue />);

    expect(
      await screen.findByRole("link", { name: "Suspicious deck" })
    ).toHaveAttribute("href", "/deck/deck-1");
    expect(screen.getByRole("link", { name: "Atraxa" })).toHaveAttribute(
      "href",
      "/deck/deck-1#comment-comment-1"
    );
    expect(screen.getByText("Rude words")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Krenko" })).toHaveAttribute(
      "href",
      "/deck/deck-2#review-review-1"
    );
    expect(screen.getByRole("link", { name: "Ana" })).toHaveAttribute(
      "href",
      "/u/ana"
    );
    expect(screen.getByRole("link", { name: "Shared deck" })).toHaveAttribute(
      "href",
      "/share/token"
    );
    expect(screen.queryByRole("link", { name: "Ramp" })).toBeNull();
    expect(screen.getByText(/No page shows this package/)).toBeInTheDocument();
    for (const kind of [
      "Deck",
      "Comment",
      "Review",
      "Player",
      "Share link",
      "Card package",
    ]) {
      expect(screen.getByText(kind)).toBeInTheDocument();
    }
  });

  it("puts the reports of one item together and closes them at once", async () => {
    answerQueue([
      aCase("deck", ITEM, {
        reportCount: 2,
        reports: [
          REPORT,
          { ...REPORT, id: "report-2", reference: "R-2", reporter: null },
        ],
      }),
      aCase(
        "profile",
        { name: "Ana" },
        { reports: [{ ...REPORT, id: "report-3", reference: "R-3" }] }
      ),
    ]);
    let sent: unknown = null;
    server.use(
      http.patch(QUEUE, async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json({ closed: 2 });
      })
    );
    const user = userEvent.setup();
    renderWithProviders(<ReportQueue />);

    await screen.findByText("2 reports");
    expect(screen.getByText("R-1, from ben")).toBeInTheDocument();
    expect(screen.getByText("R-2, from unknown user")).toBeInTheDocument();
    const [markReviewed] = screen.getAllByRole("button", {
      name: "Mark reviewed",
    });
    if (!markReviewed) throw new Error("no case to close");
    await user.click(markReviewed);

    await waitFor(() =>
      expect(screen.queryByText("Suspicious deck")).toBeNull()
    );
    expect(screen.getByText("Ana")).toBeInTheDocument();
    expect(sent).toEqual({
      reportIds: ["report-1", "report-2"],
      status: "reviewed",
    });
  });

  it("reads the queue again when an item has more reports than it listed", async () => {
    answerQueue(
      [aCase("deck", ITEM, { reportCount: 3 })],
      [aCase("deck", ITEM, { reportCount: 2 })]
    );
    server.use(http.patch(QUEUE, () => HttpResponse.json({ closed: 1 })));
    const user = userEvent.setup();
    renderWithProviders(<ReportQueue />);

    expect(
      await screen.findByText(/2 more reports are not listed here/)
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Dismiss" }));

    expect(await screen.findByText("2 reports")).toBeInTheDocument();
  });

  it("says when an item was deleted or is no longer public", async () => {
    answerQueue([
      aCase("comment", null),
      aCase("deck", {
        path: null,
        isPublic: false,
        author: null,
        authorLabel: null,
      }),
    ]);

    renderWithProviders(<ReportQueue />);

    expect(
      await screen.findByText("This content was deleted.")
    ).toBeInTheDocument();
    expect(screen.getByText("No longer public")).toBeInTheDocument();
    expect(screen.getByText("By unknown user")).toBeInTheDocument();
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("words every reason and its category", async () => {
    // Keyed by the shared union, so a new reason fails to compile here until
    // its wording is pinned too.
    const words: Readonly<Record<ReportReason, readonly [string, string]>> = {
      spam: ["Spam", "Against the site’s rules"],
      harassment: ["Harassment", "Against the site’s rules"],
      illegal_content: ["Illegal content", "Against the law"],
      other: ["Other", "Against the site’s rules"],
    };
    answerQueue([
      aCase("deck", ITEM, {
        reportCount: REPORT_REASONS.length,
        reports: REPORT_REASONS.map((reason) => ({
          ...REPORT,
          id: reason,
          reason,
          explanation: "",
        })),
      }),
    ]);

    renderWithProviders(<ReportQueue />);

    for (const reason of REPORT_REASONS) {
      const [label, category] = words[reason];
      const line = (await screen.findByText(label)).closest("li");
      if (!line) throw new Error(`no line for ${reason}`);
      expect(within(line).getByText(category)).toBeInTheDocument();
      expect(
        within(line).getByText("No explanation was given.")
      ).toBeInTheDocument();
    }
  });

  // I-49 requirement 2.5: an error has an icon of its own beside its words.
  it("shows the error icon when the reports cannot be read, and reads them again", async () => {
    server.use(http.get(QUEUE, () => new HttpResponse(null, { status: 500 })));
    const user = userEvent.setup();
    renderWithProviders(<ReportQueue />);

    const notice = await screen.findByRole("alert");
    expect(notice.querySelector("[data-status='error']")).toBeInTheDocument();
    answerQueue([]);
    await user.click(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByText("Queue cleared")).toBeInTheDocument();
  });

  it("shows a restricted-access message when the API forbids the viewer", async () => {
    server.use(http.get(QUEUE, () => new HttpResponse(null, { status: 403 })));

    renderWithProviders(<ReportQueue />);

    expect(
      await screen.findByText(/moderation access is required/i)
    ).toBeInTheDocument();
  });
});
