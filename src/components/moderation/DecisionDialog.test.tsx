/**
 * Hiding a reported item from the queue, and restoring it from the list of
 * hidden ones (I-38 slice 9). MSW answers the routes.
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import type { HiddenItem } from "@/lib/community/moderation/decision-contract";
import type { ReportCase } from "@/lib/community/reports/report-contract";
import { setupMsw } from "@/test/msw";
import { renderWithProviders } from "@/test/render";
import { HiddenItems } from "./HiddenItems";
import { ReportQueue } from "./ReportQueue";

const QUEUE = "*/api/moderation/reports";
const DECISIONS = "*/api/moderation/decisions";
const server = setupMsw();

const ITEM = {
  name: "Atraxa",
  text: "Buy my cards",
  author: "ana",
  authorLabel: "Ana (@ana)",
  path: "/deck/deck-1#comment-comment-1",
  isPublic: true,
  isHidden: false,
};
const CASE: ReportCase = {
  target: { type: "comment", id: "comment-1" },
  item: ITEM,
  isOwn: false,
  reportCount: 1,
  reports: [
    {
      id: "report-1",
      reference: "R-1",
      reason: "spam",
      explanation: "",
      createdAt: "2026-12-26T10:00:00.000Z",
      reporter: "ben",
    },
  ],
};
const HIDDEN: HiddenItem = {
  target: { type: "comment", id: "comment-1" },
  item: { ...ITEM, isPublic: false, isHidden: true },
  reasons: {
    ground: "rules",
    facts: "It is an advert.",
    decidedAt: "2026-12-27T10:00:00.000Z",
  },
  isOwn: false,
};

/** Serves the queue and the hidden items, and records each decision sent. */
function serve({
  cases = [CASE],
  hidden = [],
  status = 201,
}: {
  cases?: readonly ReportCase[];
  hidden?: readonly HiddenItem[];
  status?: number;
}): unknown[] {
  const sent: unknown[] = [];
  let items = hidden;
  server.use(
    http.get(QUEUE, () => HttpResponse.json({ cases })),
    http.get(DECISIONS, () => HttpResponse.json({ items })),
    http.post(DECISIONS, async ({ request }) => {
      sent.push(await request.json());
      if (status >= 400) return HttpResponse.json({ error: "no" }, { status });
      items = items.length === 0 ? [HIDDEN] : [];
      return HttpResponse.json({ changed: true }, { status });
    })
  );
  return sent;
}

/** Opens the confirmation and fills it in. */
async function fillHiding(facts: string) {
  const user = userEvent.setup();
  await user.click(await screen.findByRole("button", { name: "Hide" }));
  const dialog = await screen.findByRole("dialog", {
    name: "Hide this comment",
  });
  const form = within(dialog);
  await user.selectOptions(
    form.getByRole("combobox", { name: "Ground" }),
    "Against the site’s rules"
  );
  await user.type(
    form.getByRole("textbox", { name: "What did you find?" }),
    facts
  );
  return { user, form };
}

describe("hiding a reported item", () => {
  it("names the item before it sends the decision, then takes the case off and lists the item as hidden", async () => {
    const sent = serve({});
    renderWithProviders(
      <>
        <ReportQueue />
        <HiddenItems />
      </>
    );
    expect(await screen.findByText("Nothing is hidden.")).toBeInTheDocument();

    const { user, form } = await fillHiding("  It is an advert.  ");
    expect(form.getByText("Atraxa")).toBeInTheDocument();
    expect(form.getByText("Buy my cards")).toBeInTheDocument();
    expect(form.getByText("Comment · By Ana (@ana)")).toBeInTheDocument();
    expect(sent).toEqual([]);
    await user.click(form.getByRole("button", { name: "Hide it" }));

    expect(await screen.findByText("Queue cleared")).toBeInTheDocument();
    expect(sent).toEqual([
      {
        action: "hide",
        target: { type: "comment", id: "comment-1" },
        ground: "rules",
        facts: "It is an advert.",
        reportIds: ["report-1"],
      },
    ]);
    expect(await screen.findByText("It is an advert.")).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("sends nothing while the reasons are only spaces", async () => {
    const sent = serve({});
    renderWithProviders(<ReportQueue />);

    const { user, form } = await fillHiding("   ");
    await user.click(form.getByRole("button", { name: "Hide it" }));

    expect(form.getByRole("alert")).toHaveTextContent(
      "Write your reasons first."
    );
    expect(sent).toEqual([]);
  });

  it.each([
    [403, /another moderator has to/],
    [404, /was deleted/],
    [500, /could not be saved/],
  ])("keeps the words when the route answers %i", async (status, words) => {
    serve({ status });
    renderWithProviders(<ReportQueue />);

    const { user, form } = await fillHiding("An advert");
    await user.click(form.getByRole("button", { name: "Hide it" }));

    expect(await form.findByRole("alert")).toHaveTextContent(words);
    expect(form.getByRole("textbox")).toHaveValue("An advert");
  });

  it("sends the deck of a reported share link", async () => {
    const sent = serve({
      cases: [{ ...CASE, target: { type: "shareLink", id: "deck-1" } }],
    });
    renderWithProviders(<ReportQueue />);
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Hide" }));
    const form = within(
      await screen.findByRole("dialog", { name: "Hide this deck" })
    );
    await user.selectOptions(form.getByRole("combobox"), "illegal");
    await user.type(form.getByRole("textbox"), "Threats");
    await user.click(form.getByRole("button", { name: "Hide it" }));

    await waitFor(() =>
      expect(sent).toEqual([
        expect.objectContaining({
          target: { type: "deck", id: "deck-1" },
          ground: "illegal",
        }),
      ])
    );
  });

  it("offers a moderator nothing on what they wrote", async () => {
    serve({ cases: [{ ...CASE, isOwn: true }] });
    renderWithProviders(<ReportQueue />);

    expect(
      await screen.findByText(/another moderator has to decide/)
    ).toBeInTheDocument();
    for (const name of ["Hide", "Dismiss", "Mark reviewed"]) {
      expect(screen.queryByRole("button", { name })).toBeNull();
    }
  });

  it.each([
    ["deleted", null],
    ["already hidden", { ...ITEM, isPublic: false, isHidden: true }],
  ])("does not offer to hide what is %s", async (_state, item) => {
    serve({ cases: [{ ...CASE, item }] });
    renderWithProviders(<ReportQueue />);

    expect(
      await screen.findByRole("button", { name: "Dismiss" })
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Hide" })).toBeNull();
  });
});

describe("the hidden items", () => {
  it("restores one after a confirmation, with the reason", async () => {
    const sent = serve({ hidden: [HIDDEN] });
    renderWithProviders(<HiddenItems />);
    const user = userEvent.setup();

    await user.click(await screen.findByRole("button", { name: "Restore" }));
    const form = within(
      await screen.findByRole("dialog", { name: "Restore this comment" })
    );
    expect(form.queryByRole("combobox")).toBeNull();
    await user.type(form.getByRole("textbox"), "It was no advert.");
    await user.click(form.getByRole("button", { name: "Restore it" }));

    expect(await screen.findByText("Nothing is hidden.")).toBeInTheDocument();
    expect(sent).toEqual([
      {
        action: "restore",
        target: { type: "comment", id: "comment-1" },
        facts: "It was no advert.",
      },
    ]);
  });

  it("leaves a moderator's own content to another one", async () => {
    serve({ hidden: [{ ...HIDDEN, isOwn: true, reasons: null }] });
    renderWithProviders(<HiddenItems />);

    expect(
      await screen.findByText("No reasons were recorded.")
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Restore" })).toBeNull();
  });

  it("says when they cannot be read, and reads them again", async () => {
    server.use(
      http.get(DECISIONS, () => new HttpResponse(null, { status: 500 }))
    );
    renderWithProviders(<HiddenItems />);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "The hidden content could not be loaded."
    );
    serve({});
    await userEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByText("Nothing is hidden.")).toBeInTheDocument();
  });
});
