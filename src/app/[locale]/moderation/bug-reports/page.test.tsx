/**
 * The moderators' list of problem reports: who may open it, what it shows of a
 * report, and what it never shows (I-52 slices 3 and 5).
 *
 * Sociable: the real page, header, list and Prisma adapter, on a stubbed client.
 */
import { screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AppRouter } from "@/test/app-router";
import { renderWithProviders } from "@/test/render";
import { getTranslations } from "@/test/server-intl";

const fake = vi.hoisted(() => ({
  auth: vi.fn(),
  getTranslations: vi.fn(),
  findUser: vi.fn(),
  findReports: vi.fn(),
  findReport: vi.fn(),
}));

vi.mock(import("@/lib/db/prisma"), async (importOriginal) => {
  const { stubPrisma } = await import("@/test/prisma-stub");
  return stubPrisma(await importOriginal(), {
    user: { findUnique: fake.findUser },
    bugReport: { findMany: fake.findReports, findUnique: fake.findReport },
  });
});
vi.mock(import("next-intl/server"), () => ({
  getTranslations: fake.getTranslations,
}));
vi.mock(import("@/lib/auth/config"), () => ({ auth: fake.auth }));

import BugReportsPage from "./page";

/** The digest Next's `notFound()` throws with, which the app router turns into a 404. */
const NOT_FOUND_DIGEST = "NEXT_HTTP_ERROR_FALLBACK;404";

const ROW = {
  id: "K7QF2-9XMPT",
  userId: "ada",
  kind: "data",
  description: "Sol Ring has no price",
  expected: "A price",
  deckId: "deck-1",
  page: "/deck/[id]",
  locale: "en",
  build: "3041ae6",
  browser: "firefox",
  browserMajor: 146,
  os: "linux",
  viewport: "large",
  errorDigest: null,
  errorEventId: null,
  createdAt: new Date("2026-12-26T10:00:00.000Z"),
  status: "fixed",
  answer: "It is done.",
  githubIssueNumber: 42,
  triagedAt: new Date("2026-12-27T10:00:00.000Z"),
  closedAt: new Date("2026-12-27T10:00:00.000Z"),
};

async function open(before?: string, state?: string): Promise<void> {
  renderWithProviders(
    <AppRouter path="/moderation/bug-reports">
      {await BugReportsPage({
        searchParams: Promise.resolve({ before, state }),
      })}
    </AppRouter>,
    {
      session: {
        user: { id: "mod", name: "Mod" },
        expires: "2099-01-01T00:00:00.000Z",
      },
    }
  );
}

beforeEach(() => {
  fake.getTranslations.mockImplementation((namespace: string) =>
    getTranslations({ locale: "en", namespace })
  );
  fake.auth.mockReset().mockResolvedValue({ user: { id: "mod" } });
  fake.findUser.mockReset().mockResolvedValue({ id: "mod", isModerator: true });
  fake.findReports.mockReset().mockResolvedValue([]);
  fake.findReport.mockReset().mockResolvedValue({ createdAt: ROW.createdAt });
});

describe("/moderation/bug-reports", () => {
  it.each([
    ["a visitor", null, null],
    ["a player", { user: { id: "ada" } }, { id: "ada", isModerator: false }],
  ])(
    "answers 404 to %s and reads no report",
    async (_who, session, account) => {
      fake.auth.mockResolvedValue(session);
      fake.findUser.mockResolvedValue(account);

      await expect(open()).rejects.toThrow(NOT_FOUND_DIGEST);
      expect(fake.findReports).not.toHaveBeenCalled();
    }
  );

  it("shows a report's words and facts, and not who sent it", async () => {
    fake.findReports.mockResolvedValue([ROW]);

    await open();

    const entry = within(screen.getByRole("article"));
    expect(
      entry.getByRole("heading", {
        name: "K7QF2-9XMPT · Wrong card or rules data",
      })
    ).toBeVisible();
    expect(entry.getByText("Sol Ring has no price")).toBeVisible();
    expect(entry.getByText("A price")).toBeVisible();
    expect(entry.getByText("firefox 146, linux, large")).toBeVisible();
    expect(entry.getByText(/Sent from an account/)).toBeVisible();
    expect(entry.getByRole("link", { name: "deck-1" })).toHaveAttribute(
      "href",
      "/deck/deck-1"
    );
    expect(screen.getByRole("article")).not.toHaveTextContent("ada");
  });

  it("shows the state, the answer and the public issue of a report", async () => {
    fake.findReports.mockResolvedValue([ROW]);

    await open();

    const entry = within(screen.getByRole("article"));
    expect(entry.getByText("Done")).toBeVisible();
    expect(entry.getByText("It is done.")).toBeVisible();
    expect(entry.getByRole("link", { name: "#42" })).toHaveAttribute(
      "href",
      "https://github.com/KaelSensei/MagicAIBuilder/issues/42"
    );
  });

  it("lists the reports to handle, and the closed ones on their own page", async () => {
    await open();
    expect(fake.findReports.mock.lastCall?.[0].where).toEqual({
      closedAt: null,
    });
    const views = within(
      screen.getByRole("navigation", { name: "Which reports" })
    );
    expect(views.getByRole("link", { name: "To handle" })).toHaveAttribute(
      "aria-current",
      "page"
    );
    expect(views.getByRole("link", { name: "Closed" })).toHaveAttribute(
      "href",
      "/moderation/bug-reports?state=closed"
    );

    await open(undefined, "closed");
    expect(fake.findReports.mock.lastCall?.[0].where).toEqual({
      closedAt: { not: null },
    });
  });

  it("keeps the view on the way to older closed reports", async () => {
    fake.findReports.mockResolvedValue(
      Array.from({ length: 51 }, (_, index) => ({
        ...ROW,
        id: `K7QF2-9X${String(index + 200)}`,
      }))
    );

    await open(undefined, "closed");

    expect(screen.getByRole("link", { name: "Older reports" })).toHaveAttribute(
      "href",
      "/moderation/bug-reports?state=closed&before=K7QF2-9X249"
    );
  });

  it("still shows a report of a kind this version does not know", async () => {
    fake.findReports.mockResolvedValue([{ ...ROW, kind: "ai_output" }]);

    await open();

    expect(
      screen.getByRole("heading", { name: "K7QF2-9XMPT · ai_output" })
    ).toBeVisible();
  });

  it("leads to the older reports when a page is full, and back", async () => {
    fake.findReports.mockResolvedValue(
      Array.from({ length: 51 }, (_, index) => ({
        ...ROW,
        id: `K7QF2-9X${String(index + 200)}`,
      }))
    );

    await open("K7QF2-9XMPT");

    expect(screen.getAllByRole("article")).toHaveLength(50);
    expect(screen.getByRole("link", { name: "Older reports" })).toHaveAttribute(
      "href",
      "/moderation/bug-reports?before=K7QF2-9X249"
    );
    expect(
      screen.getByRole("link", { name: "Newest reports" })
    ).toHaveAttribute("href", "/moderation/bug-reports");
  });

  it("leads to the queue of reported content, of every kind", async () => {
    await open();

    expect(
      screen.getByRole("link", { name: "Content reports" })
    ).toHaveAttribute("href", "/moderation/reports");
  });

  it("says there is none", async () => {
    await open();

    expect(screen.getByText("No problem report here.")).toBeVisible();
  });

  it("says so when the reports cannot be read, as before the migration", async () => {
    fake.findReports.mockRejectedValue(new Error("no such table"));

    await open();

    expect(screen.getByRole("alert")).toHaveTextContent(
      "The problem reports cannot be read right now."
    );
  });
});
