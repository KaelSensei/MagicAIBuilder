import { describe, expect, it } from "vitest";
import { counterId } from "./counter-id";

const KEY = { scope: "signup", subject: "203.0.113.7" };

describe("counterId", () => {
  it("names the limit and hides the subject", () => {
    const id = counterId(KEY, "secret");

    expect(id).toMatch(/^signup:[\w-]{43}$/);
    expect(id).not.toContain("203");
  });

  it("is the same for the same key, and another for any other key or secret", () => {
    const ids = [
      counterId(KEY, "secret"),
      counterId(KEY, "other secret"),
      counterId({ ...KEY, subject: "203.0.113.8" }, "secret"),
      counterId({ ...KEY, scope: "sign-in" }, "secret"),
    ];

    expect(counterId({ ...KEY }, "secret")).toBe(ids[0]);
    expect(new Set(ids.map((id) => id.split(":")[1])).size).toBe(4);
  });
});
