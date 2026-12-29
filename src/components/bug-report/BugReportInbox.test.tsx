/**
 * Handling a problem report from the moderators' list: its state and answer,
 * and the public GitHub issue (I-52 slice 5). MSW answers the route.
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { StoredBugReport } from "@/lib/bug-report/bug-report-store";
import { AppRouter } from "@/test/app-router";
import { setupMsw } from "@/test/msw";
import { renderWithProviders, type TestLocale } from "@/test/render";
import { BugReportInbox } from "./BugReportInbox";

const ENDPOINT = "*/api/moderation/bug-reports";
const ISSUES = "https://github.com/KaelSensei/MagicAIBuilder/issues";
const server = setupMsw();
const refresh = vi.fn();

beforeEach(() => refresh.mockReset());

const REPORT: StoredBugReport = {
  reference: "K7QF2-9XMPT",
  receivedAt: new Date("2026-12-26T10:00:00.000Z"),
  kind: "bug",
  description: "My curve is empty, I am Ana",
  expected: "A curve",
  deckId: "deck-1",
  fromAccount: true,
  page: "/builder/[deckId]",
  locale: "en",
  build: "3041ae6",
  browser: "firefox",
  browserMajor: 146,
  os: "linux",
  viewport: "large",
  errorDigest: "2338841203",
  errorEventId: null,
  status: "confirmed",
  answer: "We saw it.",
  issueNumber: null,
  triagedAt: new Date("2026-12-27T10:00:00.000Z"),
};

/** Answers each save with a status, and records what was sent. */
function serve(status = 200): unknown[] {
  const sent: unknown[] = [];
  server.use(
    http.patch(ENDPOINT, async ({ request }) => {
      sent.push(await request.json());
      return HttpResponse.json({}, { status });
    })
  );
  return sent;
}

function show(
  report: Partial<StoredBugReport> = {},
  locale: TestLocale = "en"
) {
  renderWithProviders(
    <AppRouter path="/moderation/bug-reports" refresh={refresh}>
      <BugReportInbox
        view="open"
        page={{ reports: [{ ...REPORT, ...report }], olderThan: null }}
      />
    </AppRouter>,
    { locale }
  );
  return userEvent.setup();
}

async function openTriage(report: Partial<StoredBugReport> = {}) {
  const user = show(report);
  await user.click(
    screen.getByRole("button", { name: "Change the state or answer" })
  );
  const dialog = within(
    await screen.findByRole("dialog", { name: "State of report K7QF2-9XMPT" })
  );
  return { user, dialog };
}

async function openIssue(report: Partial<StoredBugReport> = {}) {
  const user = show(report);
  await user.click(screen.getByRole("button", { name: "Follow on GitHub" }));
  const dialog = within(
    await screen.findByRole("dialog", {
      name: "GitHub issue for report K7QF2-9XMPT",
    })
  );
  return { user, dialog };
}

describe("the state of a report and the answer to its sender", () => {
  it("saves both over what the moderator read, then says so", async () => {
    const sent = serve();
    const { user, dialog } = await openTriage({ issueNumber: 42 });

    await user.selectOptions(
      dialog.getByRole("combobox", { name: "State" }),
      "Done"
    );
    expect(
      dialog.getByText(/The sender reads: “We made the change\./)
    ).toBeVisible();
    const answer = dialog.getByRole("textbox", {
      name: "Answer to the sender (optional)",
    });
    await user.clear(answer);
    await user.type(answer, "It is done.");
    await user.click(dialog.getByRole("button", { name: "Save" }));

    const saved = await screen.findByText(
      "Report K7QF2-9XMPT is saved. Its state: Done."
    );
    await waitFor(() => expect(saved).toHaveFocus());
    expect(screen.queryByRole("dialog")).toBeNull();
    // The list is the server's: it is read again.
    expect(refresh).toHaveBeenCalledOnce();
    expect(sent).toEqual([
      {
        reference: "K7QF2-9XMPT",
        status: "fixed",
        answer: "It is done.",
        issueNumber: 42,
        seenAt: "2026-12-27T10:00:00.000Z",
      },
    ]);
  });

  it.each([
    [404, "This report no longer exists: its sender deleted their account."],
    [409, /Someone changed this report after you opened it/],
    [500, /Nothing was saved. Your text is still here/],
  ])("keeps the text when the save answers %s", async (status, message) => {
    serve(status);
    const { user, dialog } = await openTriage();

    await user.click(dialog.getByRole("button", { name: "Save" }));

    expect(await dialog.findByRole("alert")).toHaveTextContent(message);
    expect(refresh).not.toHaveBeenCalled();
    expect(dialog.getByDisplayValue("We saw it.")).toBeVisible();
  });

  it("offers no answer on an anonymous report, and says why", async () => {
    const sent = serve();
    const { user, dialog } = await openTriage({
      fromAccount: false,
      answer: null,
      triagedAt: null,
    });

    expect(dialog.queryByRole("textbox")).toBeNull();
    expect(dialog.getByText(/sent without an account/)).toBeVisible();
    expect(dialog.queryByText(/The sender reads/)).toBeNull();
    await user.click(dialog.getByRole("button", { name: "Save" }));

    await waitFor(() =>
      expect(sent).toEqual([
        expect.objectContaining({ answer: null, seenAt: null }),
      ])
    );
  });

  it("gives the focus back to its button when it is cancelled", async () => {
    const { user, dialog } = await openTriage();

    await user.click(dialog.getByRole("button", { name: "Cancel" }));

    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Change the state or answer" })
      ).toHaveFocus()
    );
  });
});

describe("the public GitHub issue of a report", () => {
  it("says the project is public before anything can be opened", async () => {
    const { dialog } = await openIssue();

    expect(
      dialog.getByText(/This GitHub project is public: anyone can read/)
    ).toBeVisible();
    expect(dialog.queryByRole("link")).toBeNull();
  });

  it("passes GitHub what the moderator wrote, and nothing of the report", async () => {
    const { user, dialog } = await openIssue();

    for (const field of dialog.getAllByRole("textbox")) {
      expect(field).toHaveValue("");
    }
    await user.type(
      dialog.getByRole("textbox", { name: "Title" }),
      "Empty curve"
    );
    await user.type(
      dialog.getByRole("textbox", { name: "Summary, in your own words" }),
      "The curve has no bars."
    );

    const link = dialog.getByRole("link", {
      name: "Open GitHub with this text (new tab)",
    });
    const address = new URL(link.getAttribute("href") ?? "");
    expect(address.origin + address.pathname).toBe(`${ISSUES}/new`);
    expect([...address.searchParams]).toEqual([
      ["title", "Empty curve"],
      ["body", "The curve has no bars."],
    ]);
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
  });

  it("asks for a shorter text when GitHub could not take it", async () => {
    const { user, dialog } = await openIssue();

    await user.type(dialog.getByRole("textbox", { name: "Title" }), "Long");
    await user.click(
      dialog.getByRole("textbox", { name: "Summary, in your own words" })
    );
    await user.paste("é".repeat(2000));

    expect(dialog.getByRole("alert")).toHaveTextContent(/too long/);
    expect(dialog.queryByRole("link")).toBeNull();
  });

  it("keeps the number of the issue, and leaves the state and the answer", async () => {
    const sent = serve();
    const { user, dialog } = await openIssue();

    await user.type(
      dialog.getByRole("textbox", { name: "Address of the issue" }),
      `${ISSUES}/42`
    );
    await user.click(dialog.getByRole("button", { name: "Save" }));

    await waitFor(() =>
      expect(sent).toEqual([
        {
          reference: "K7QF2-9XMPT",
          status: "confirmed",
          answer: "We saw it.",
          issueNumber: 42,
          seenAt: "2026-12-27T10:00:00.000Z",
        },
      ])
    );
  });

  it("refuses the address of anything else, and sends nothing", async () => {
    const sent = serve();
    const { user, dialog } = await openIssue();
    const address = dialog.getByRole("textbox", {
      name: "Address of the issue",
    });

    await user.type(address, "https://example.org/issues/42");
    await user.click(dialog.getByRole("button", { name: "Save" }));

    expect(dialog.getByRole("alert")).toHaveTextContent(
      "This is not an issue of this project."
    );
    expect(address).toHaveFocus();
    expect(address).toBeInvalid();
    expect(sent).toEqual([]);
  });

  it("takes the link away when the address is emptied", async () => {
    const sent = serve();
    const { user, dialog } = await openIssue({ issueNumber: 42 });
    const address = dialog.getByRole("textbox", {
      name: "Address of the issue",
    });
    expect(address).toHaveValue(`${ISSUES}/42`);

    await user.clear(address);
    await user.click(dialog.getByRole("button", { name: "Save" }));

    await waitFor(() =>
      expect(sent).toEqual([expect.objectContaining({ issueNumber: null })])
    );
  });

  it("is written in French", async () => {
    const user = show({}, "fr");

    await user.click(screen.getByRole("button", { name: "Suivre sur GitHub" }));

    expect(
      await screen.findByText(/Ce projet GitHub est public/)
    ).toBeVisible();
  });
});
