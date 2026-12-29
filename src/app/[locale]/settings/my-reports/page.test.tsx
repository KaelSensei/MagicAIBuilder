/**
 * Settings → My reports: whose reports it lists, what it says of each, and what
 * it never shows (I-52 requirement 2.6).
 *
 * Sociable: the real page, header, list and Prisma adapter, on a stubbed client.
 */
import { screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AppRouter } from "@/test/app-router";
import { renderWithProviders, type TestLocale } from "@/test/render";
import { getTranslations } from "@/test/server-intl";

const fake = vi.hoisted(() => ({
  auth: vi.fn(),
  getLocale: vi.fn(),
  getTranslations: vi.fn(),
  findUser: vi.fn(),
  findReports: vi.fn(),
}));

vi.mock(import("@/lib/db/prisma"), async (importOriginal) => {
  const { stubPrisma } = await import("@/test/prisma-stub");
  return stubPrisma(await importOriginal(), {
    user: { findUnique: fake.findUser },
    bugReport: { findMany: fake.findReports },
  });
});
vi.mock(import("next-intl/server"), () => ({
  getLocale: fake.getLocale,
  getTranslations: fake.getTranslations,
}));
vi.mock(import("@/lib/auth/config"), () => ({ auth: fake.auth }));

import MyReportsPage from "./page";

const ROW = {
  id: "K7QF2-9XMPT",
  createdAt: new Date("2026-12-26T10:00:00.000Z"),
  kind: "bug",
  description: "The curve is empty",
  expected: "A curve",
  status: "fixed",
  answer: "It was the lands. Thank you!",
  githubIssueNumber: 42,
  triagedAt: new Date("2026-12-27T10:00:00.000Z"),
};

async function open(locale: TestLocale = "en"): Promise<void> {
  fake.getTranslations.mockImplementation((namespace: string) =>
    getTranslations({ locale, namespace })
  );
  renderWithProviders(
    <AppRouter path="/settings/my-reports">{await MyReportsPage()}</AppRouter>,
    {
      locale,
      session: {
        user: { id: "ada", name: "Ada" },
        expires: "2099-01-01T00:00:00.000Z",
      },
    }
  );
}

beforeEach(() => {
  vi.stubEnv("PLAYWRIGHT_TEST", "0");
  fake.getLocale.mockResolvedValue("en");
  fake.auth.mockReset().mockResolvedValue({ user: { id: "ada" } });
  fake.findUser.mockReset().mockResolvedValue({ id: "ada" });
  fake.findReports.mockReset().mockResolvedValue([]);
});

describe("Settings → My reports", () => {
  it("sends a guest to sign in, and reads no report", async () => {
    fake.auth.mockResolvedValue(null);
    fake.findUser.mockResolvedValue(null);

    await expect(open()).rejects.toThrow("NEXT_REDIRECT");
    expect(fake.findReports).not.toHaveBeenCalled();
  });

  it("reads the player's own reports, and no more of them than it shows", async () => {
    await open();

    const query = fake.findReports.mock.lastCall?.[0];
    expect(query.where).toEqual({ userId: "ada" });
    expect(Object.keys(query.select).toSorted()).toEqual([
      "answer",
      "createdAt",
      "description",
      "expected",
      "githubIssueNumber",
      "id",
      "kind",
      "status",
      "triagedAt",
    ]);
  });

  it("says what became of a report, with the answer and the public issue", async () => {
    fake.findReports.mockResolvedValue([ROW]);

    await open();

    const entry = within(screen.getByRole("article"));
    expect(
      entry.getByRole("heading", { name: "Done" })
    ).toHaveAccessibleDescription(/A bug · K7QF2-9XMPT/);
    expect(
      entry.getByText(
        "We made the change. It may take a few days to reach the site."
      )
    ).toBeVisible();
    expect(entry.getByText("The curve is empty")).toBeVisible();
    expect(entry.getByText("It was the lands. Thank you!")).toBeVisible();
    expect(
      entry.getByRole("link", { name: "Follow the work on GitHub (new tab)" })
    ).toHaveAttribute(
      "href",
      "https://github.com/KaelSensei/MagicAIBuilder/issues/42"
    );
  });

  it("shows a report nobody has looked at, without an empty answer or link", async () => {
    fake.findReports.mockResolvedValue([
      {
        ...ROW,
        status: null,
        answer: null,
        githubIssueNumber: null,
        triagedAt: null,
        expected: null,
      },
    ]);

    await open();

    const entry = within(screen.getByRole("article"));
    expect(entry.getByRole("heading", { name: "Received" })).toBeVisible();
    expect(entry.queryByText("Our answer")).toBeNull();
    expect(entry.queryByText(/Updated/)).toBeNull();
    expect(entry.queryByRole("link")).toBeNull();
  });

  it("says when there is none, and where to send one", async () => {
    await open();

    expect(
      screen.getByText(/^You have not sent a report from this account\./)
    ).toBeVisible();
    expect(
      within(screen.getByRole("main")).getByRole("link", {
        name: "Report a problem",
      })
    ).toHaveAttribute("href", "/report-problem");
  });

  it("says that older reports are in the download once the list is full", async () => {
    fake.findReports.mockResolvedValue(
      Array.from({ length: 50 }, (_, index) => ({
        ...ROW,
        id: `K7QF2-9X${String(index + 200)}`,
      }))
    );

    await open();

    expect(
      screen.getByText(/Only your latest 50 reports are shown/)
    ).toBeVisible();
  });

  it("says so when the reports cannot be read, as before the migration", async () => {
    fake.findReports.mockRejectedValue(new Error("no such column"));

    await open();

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Your reports cannot be read right now."
    );
  });

  it("is written in French", async () => {
    fake.findReports.mockResolvedValue([ROW]);

    await open("fr");

    expect(
      screen.getByRole("heading", { level: 1, name: "Mes rapports" })
    ).toBeVisible();
    expect(screen.getByRole("heading", { name: "Fait" })).toBeVisible();
    expect(screen.getByText("Notre réponse")).toBeVisible();
  });
});
