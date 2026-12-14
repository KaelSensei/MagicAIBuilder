// @vitest-environment node
/** `GET /api/rules/commander` (I-48 slice 5), sociable: the real route and rules. */
import { describe, expect, it } from "vitest";
import { GET } from "./route";

describe("GET /api/rules/commander", () => {
  it("answers the newest announcement, for a browser to keep five minutes", async () => {
    const response = GET();

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe(
      "public, max-age=300, must-revalidate"
    );
    expect(await response.json()).toEqual({
      date: "2026-12-14",
      changes: expect.arrayContaining([
        expect.objectContaining({
          list: "gameChangers",
          added: expect.arrayContaining(["Mana Drain"]),
        }),
      ]),
    });
  });
});
