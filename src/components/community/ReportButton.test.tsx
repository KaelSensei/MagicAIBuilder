/**
 * Reporting a public item, from the button to the reference (I-38 requirements
 * 2.1 to 2.5).
 *
 * Sociable: the real dialog, form, client and catalogs; MSW answers
 * `POST /api/reports`. The dialog's chunk is the real dynamic import, except
 * where a test fails it.
 */
import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { afterEach, describe, expect, it, vi } from "vitest";
import { onDemandPart } from "@/lib/async/on-demand-part";
import {
  aChunkLoadError,
  controlledImport,
} from "@/lib/async/testing/controlled-import";
import type { ReportTarget } from "@/lib/community/reports/report-contract";
import { logger } from "@/lib/logger";
import { setupMsw } from "@/test/msw";
import {
  renderWithProviders,
  type RenderWithProvidersOptions,
} from "@/test/render";
import { ReportButton } from "./ReportButton";
import type { ReportDialog } from "./ReportDialog";

// jsdom has no router; the sign-in link brings the reader back to this page.
vi.mock(import("next/navigation"), async (importOriginal) => ({
  ...(await importOriginal()),
  usePathname: () => "/deck/deck-1",
}));

const server = setupMsw();
const COMMENT: ReportTarget = { type: "comment", id: "comment-1" };
const TROUBLE = "It threatens a player.";

afterEach(() => {
  vi.restoreAllMocks();
});

/** Answers every report, and keeps what was sent. */
function answerWith(status: number, body: object): unknown[] {
  const sent: unknown[] = [];
  server.use(
    http.post("*/api/reports", async ({ request }) => {
      sent.push(await request.json());
      return HttpResponse.json(body, { status });
    })
  );
  return sent;
}

async function openReport(options: RenderWithProvidersOptions = {}) {
  const user = userEvent.setup();
  renderWithProviders(<ReportButton target={COMMENT} />, options);
  const button = screen.getByRole("button");
  await user.click(button);
  return { user, button, dialog: await screen.findByRole("dialog") };
}

async function fillAndSend(
  { user, dialog }: Awaited<ReturnType<typeof openReport>>,
  explanation = TROUBLE
) {
  await user.selectOptions(
    within(dialog).getByRole("combobox", { name: "Reason" }),
    "Harassment"
  );
  await user.type(
    within(dialog).getByRole("textbox", { name: "What is wrong?" }),
    explanation
  );
  await user.click(
    within(dialog).getByRole("checkbox", { name: /in good faith/ })
  );
  await user.click(
    within(dialog).getByRole("button", { name: "Submit report" })
  );
}

describe("the report button", () => {
  it.each<[ReportTarget["type"], string, string]>([
    ["deck", "Report deck", "Signaler le deck"],
    ["comment", "Report comment", "Signaler le commentaire"],
    ["review", "Report review", "Signaler l’avis"],
    ["profile", "Report player", "Signaler le joueur"],
    ["package", "Report package", "Signaler le paquet"],
    ["shareLink", "Report deck", "Signaler le deck"],
  ])("names a %s in both languages", (type, english, french) => {
    const button = <ReportButton target={{ type, id: "x" }} />;
    const { unmount } = renderWithProviders(button);
    expect(screen.getByRole("button", { name: english })).toBeInTheDocument();
    unmount();
    renderWithProviders(button, { locale: "fr" });
    expect(screen.getByRole("button", { name: french })).toBeInTheDocument();
  });

  // I-117 requirement 6.1.
  it("is at least 44 px each way under a finger", () => {
    renderWithProviders(<ReportButton target={COMMENT} />);

    expect(screen.getByRole("button")).toHaveClass(
      "[@media(pointer:coarse)]:min-h-11",
      "[@media(pointer:coarse)]:min-w-11"
    );
  });

  it("gives focus back when the dialog closes", async () => {
    const { user, button } = await openReport();

    await user.keyboard("{Escape}");

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await waitFor(() => expect(button).toHaveFocus());
  });

  it("says when the dialog could not load, and loads it on the next press", async () => {
    vi.spyOn(logger, "error").mockImplementation(() => undefined);
    const code = controlledImport<typeof ReportDialog>();
    renderWithProviders(
      <ReportButton
        target={COMMENT}
        code={onDemandPart("ReportDialog", code.importCode)}
      />
    );
    const user = userEvent.setup();
    await user.click(screen.getByRole("button"));
    await act(async () => code.calls[0]?.reject(aChunkLoadError()));

    expect(await screen.findByRole("alert")).toBeInTheDocument();
    await user.click(screen.getByRole("button"));
    expect(code.calls).toHaveLength(2);
  });
});

describe("the report dialog", () => {
  it("sends what the player says of the item, and gives the reference", async () => {
    const sent = answerWith(201, {
      status: "pending",
      reference: "R-X7K2Q9ZT",
    });
    const opened = await openReport();
    expect(opened.dialog).toHaveAccessibleName("Report this comment");

    await fillAndSend(opened, `  ${TROUBLE}`);

    const reference = await screen.findByText("Your reference: R-X7K2Q9ZT");
    expect(screen.getByText("Report submitted")).toBeInTheDocument();
    // The form took the focused button with it.
    expect(reference.parentElement).toHaveFocus();
    expect(sent).toEqual([
      {
        target: COMMENT,
        reason: "harassment",
        explanation: TROUBLE,
        goodFaith: true,
      },
    ]);
  });

  it("says when a moderator closed the player's earlier report", async () => {
    answerWith(200, { status: "closed", reference: "R-OLD" });

    await fillAndSend(await openReport());

    expect(
      await screen.findByText(/already closed your earlier report/)
    ).toBeInTheDocument();
    expect(screen.queryByText("Report submitted")).toBeNull();
  });

  it("sets illegal content apart from what breaks the site's rules, and chooses neither", async () => {
    const { dialog } = await openReport();

    const optionsOf = (group: string) =>
      within(within(dialog).getByRole("group", { name: group }))
        .getAllByRole("option")
        .map((option) => option.textContent);
    expect(optionsOf("Against the law")).toEqual(["Illegal content"]);
    expect(optionsOf("Against the site’s rules")).toEqual([
      "Spam",
      "Harassment",
      "Other",
    ]);
    expect(within(dialog).getByRole("combobox")).toHaveValue("");
  });

  it("asks for a reason, an explanation and the statement before it sends", async () => {
    const sent = answerWith(201, { status: "pending", reference: "R-1" });
    const { user, dialog } = await openReport();

    for (const field of [
      within(dialog).getByRole("combobox"),
      within(dialog).getByRole("textbox"),
      within(dialog).getByRole("checkbox"),
    ]) {
      expect(field).toBeRequired();
    }
    await user.click(
      within(dialog).getByRole("button", { name: "Submit report" })
    );
    expect(sent).toEqual([]);
  });

  it("does not send an explanation made of spaces", async () => {
    const sent = answerWith(201, { status: "pending", reference: "R-1" });

    await fillAndSend(await openReport(), "   ");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Write what is wrong before you send the report."
    );
    expect(sent).toEqual([]);
  });

  it.each([
    [403, "You cannot report what you wrote yourself."],
    [404, "This is no longer public, or it was deleted."],
    // I-38 requirement 5.3: the route refuses a player who reports too fast.
    [429, "Too many actions in a short time. Wait a minute, then try again."],
    [500, "Could not submit the report. Please try again."],
    [401, "You need an account to send a report."],
  ])("keeps the text and says why after a %i", async (status, words) => {
    answerWith(status, { error: "No" });

    await fillAndSend(await openReport());

    expect(await screen.findByRole("alert")).toHaveTextContent(words);
    expect(screen.getByRole("textbox")).toHaveValue(TROUBLE);
    expect(screen.getByRole("button", { name: "Submit report" })).toBeEnabled();
  });

  it("offers a visitor an account instead of a form", async () => {
    const { dialog } = await openReport({ session: null });

    expect(within(dialog).queryByRole("textbox")).toBeNull();
    expect(
      within(dialog).getByRole("link", { name: "Sign in" })
    ).toHaveAttribute("href", "/auth/signin?callbackUrl=%2Fdeck%2Fdeck-1");
  });
});
