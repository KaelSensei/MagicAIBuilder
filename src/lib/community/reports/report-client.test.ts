/** What the report client sends, and what it makes of each answer. */
import { http, HttpResponse } from "msw";
import { expect, it } from "vitest";
import { setupMsw } from "@/test/msw";
import { closeReportCase, fetchReportQueue, sendReport } from "./report-client";
import type { ReportRequest } from "./report-contract";

const server = setupMsw();

const REPORT: ReportRequest = {
  target: { type: "comment", id: "comment-1" },
  reason: "spam",
  explanation: "An advert.",
  goodFaith: true,
};

it("sends a report and answers its reference", async () => {
  let sent: unknown = null;
  server.use(
    http.post("*/api/reports", async ({ request }) => {
      sent = await request.json();
      return HttpResponse.json(
        { status: "pending", reference: "R-1" },
        { status: 201 }
      );
    })
  );

  expect(await sendReport(REPORT)).toEqual({
    status: "pending",
    reference: "R-1",
  });
  expect(sent).toEqual(REPORT);
});

it("rejects with the status of a refusal", async () => {
  server.use(
    http.post("*/api/reports", () =>
      HttpResponse.json({ error: "Unauthorized" }, { status: 401 })
    )
  );

  await expect(sendReport(REPORT)).rejects.toMatchObject({ status: 401 });
});

it("reads the queue, and closes the reports of a case", async () => {
  let sent: unknown = null;
  server.use(
    http.get("*/api/moderation/reports", () =>
      HttpResponse.json({ cases: [] })
    ),
    http.patch("*/api/moderation/reports", async ({ request }) => {
      sent = await request.json();
      return HttpResponse.json({ closed: 2 });
    })
  );

  expect(await fetchReportQueue()).toEqual({ cases: [] });
  expect(await closeReportCase(["r1", "r2"], "dismissed")).toEqual({
    closed: 2,
  });
  expect(sent).toEqual({ reportIds: ["r1", "r2"], status: "dismissed" });
});
