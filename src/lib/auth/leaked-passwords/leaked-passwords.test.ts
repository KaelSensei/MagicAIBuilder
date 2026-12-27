import { describe, expect, it, vi } from "vitest";
import { leakedPasswordsWithFallback } from "./leaked-passwords";
import {
  inMemoryLeakedPasswords,
  silentLeakedPasswords,
} from "./testing/in-memory-leaked-passwords";
import {
  KNOWN_LEAK,
  LEAKED_PASSWORDS_CONTRACT_CASES,
} from "./testing/leaked-passwords-contract";

describe("in-memory leaked passwords, contract", () => {
  it.each(LEAKED_PASSWORDS_CONTRACT_CASES)("$name", ({ run }) =>
    run(inMemoryLeakedPasswords(KNOWN_LEAK))
  );
});

describe("the service with the list behind it", () => {
  it("believes the service, and leaves the list alone", async () => {
    const onFailure = vi.fn();
    const check = leakedPasswordsWithFallback({
      service: inMemoryLeakedPasswords("known to the service"),
      list: inMemoryLeakedPasswords("known to the list"),
      onFailure,
    });

    expect(await check.includes("known to the service")).toBe(true);
    expect(await check.includes("known to the list")).toBe(false);
    expect(onFailure).not.toHaveBeenCalled();
  });

  it("lets the list decide when the service does not answer", async () => {
    const onFailure = vi.fn();
    const check = leakedPasswordsWithFallback({
      service: silentLeakedPasswords,
      list: inMemoryLeakedPasswords("known to the list"),
      onFailure,
    });

    expect(await check.includes("known to the list")).toBe(true);
    expect(await check.includes("known to nobody")).toBe(false);
    expect(onFailure).toHaveBeenCalledWith("service", expect.any(Error));
  });

  it("lets the player go on when neither answers", async () => {
    const onFailure = vi.fn();
    const check = leakedPasswordsWithFallback({
      service: silentLeakedPasswords,
      list: silentLeakedPasswords,
      onFailure,
    });

    expect(await check.includes(KNOWN_LEAK)).toBe(false);
    expect(onFailure.mock.calls.map(([source]) => source)).toEqual([
      "service",
      "list",
    ]);
  });
});
