/**
 * Why an AI call was refused, read from the response the routes send
 * (`aiCallDenialBody`), and what is left when it cannot be read.
 */
import { describe, expect, it } from "vitest";
import { aiCallDenialBody, type AiCallDenial } from "./denial";
import { readAiCallRefusalResponse } from "./refusal";

const JANUARY = new Date("2027-01-01T00:00:00.000Z");

function answer(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status });
}

describe("readAiCallRefusalResponse", () => {
  it.each<[number, AiCallDenial]>([
    [
      429,
      {
        code: "allowance_exhausted",
        route: "suggest",
        limit: 20,
        resetsAt: JANUARY,
      },
    ],
    [503, { code: "ai_spend_ceiling_reached", resetsAt: JANUARY }],
  ])("reads back the denial a %i carries", async (status, denial) => {
    const response = answer(status, aiCallDenialBody(denial));

    await expect(readAiCallRefusalResponse(response)).resolves.toEqual(denial);
  });

  it("asks for an account on a 401, without loading the reader", async () => {
    const response = answer(401, { error: "Unauthorized" });

    await expect(
      readAiCallRefusalResponse(response, () =>
        Promise.reject(new Error("the reader was loaded"))
      )
    ).resolves.toEqual({ code: "sign_in_required" });
  });

  it.each([
    ["another error", { error: "Too many requests" }],
    ["a denial without its date", { code: "ai_spend_ceiling_reached" }],
    [
      "a denial of a route it does not know",
      {
        code: "allowance_exhausted",
        route: "draw",
        limit: 1,
        resetsAt: JANUARY.toISOString(),
      },
    ],
  ])("reads no refusal in %s", async (_label, body) => {
    await expect(
      readAiCallRefusalResponse(answer(429, body))
    ).resolves.toBeUndefined();
  });

  it("reads no refusal when its reader does not load, so the caller reports a failed call", async () => {
    const response = answer(
      503,
      aiCallDenialBody({ code: "ai_spend_ceiling_reached", resetsAt: JANUARY })
    );

    await expect(
      readAiCallRefusalResponse(response, () =>
        Promise.reject(new Error("Loading chunk 4414 failed."))
      )
    ).resolves.toBeUndefined();
  });
});
