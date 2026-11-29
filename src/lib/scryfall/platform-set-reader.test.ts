// @vitest-environment node
/**
 * I-50 slice 1: set codes come from one sets list, Scryfall's `/sets`, read
 * once and reused for 24 hours, never from one request per card or per set.
 *
 * Sociable at the adapter boundary: a recording stand-in answers the sets
 * list, and the clock is a variable.
 *
 * @module scryfall/platform-set-reader.test
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { logger } from "@/lib/logger";
import { SET_CODE_TTL_MS } from "./card-platform";
import { setsFromScryfall } from "./platform-set-reader";
import { PLATFORM_SET_READER_CONTRACT } from "./testing/platform-reader-contract";

const DOMINARIA = { code: "dom", arena_code: "dar", mtgo_code: "dar" };
const MAGIC_2010 = { code: "m10", mtgo_code: "m10" };
const ELDRAINE = { code: "eld", arena_code: "eld", mtgo_code: "eld" };

/** Scryfall's sets list, and how many times it was asked for. */
interface SetListStandIn {
  readonly requests: string[];
  readonly loadSets: () => Promise<readonly unknown[]>;
}

/** @param answers - one answer per request, in order; a string rejects with it */
function setListStandIn(
  ...answers: readonly (readonly unknown[] | string)[]
): SetListStandIn {
  const requests: string[] = [];
  return {
    requests,
    loadSets: async () => {
      const answer = answers[Math.min(requests.length, answers.length - 1)];
      requests.push("/sets");
      if (typeof answer === "string") throw new Error(answer);
      return answer ?? [];
    },
  };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("setsFromScryfall", () => {
  it("reads Scryfall's sets list once for the sets of many cards", async () => {
    const standIn = setListStandIn([DOMINARIA, MAGIC_2010, ELDRAINE]);
    const reader = setsFromScryfall({
      loadSets: standIn.loadSets,
      now: () => 0,
    });

    const first = await reader.read(["dom", "m10"]);
    const second = await reader.read(["eld"]);

    expect(standIn.requests).toHaveLength(1);
    expect(first.sets.get("dom")?.arena_code).toBe("dar");
    expect(first.sets.get("m10")?.arena_code).toBeNull();
    expect(second.sets.get("eld")?.mtgo_code).toBe("eld");
  });

  it("reads the list again once 24 hours have passed", async () => {
    let now = 0;
    const standIn = setListStandIn([DOMINARIA]);
    const reader = setsFromScryfall({
      loadSets: standIn.loadSets,
      now: () => now,
    });

    await reader.read(["dom"]);
    now = SET_CODE_TTL_MS - 1;
    await reader.read(["dom"]);
    expect(standIn.requests).toHaveLength(1);

    now = SET_CODE_TTL_MS;
    await reader.read(["dom"]);
    expect(standIn.requests).toHaveLength(2);
  });

  it("knows no set after a failed read, and asks again on the next one", async () => {
    const warn = vi.spyOn(logger, "warn").mockImplementation(() => undefined);
    const standIn = setListStandIn("Scryfall did not answer", [DOMINARIA]);
    const reader = setsFromScryfall({
      loadSets: standIn.loadSets,
      now: () => 0,
    });

    const failed = await reader.read(["dom"]);
    const retried = await reader.read(["dom"]);

    expect(warn).toHaveBeenCalledWith(
      "Scryfall sets list failed",
      "Platform set reader",
      expect.any(Error)
    );
    expect(failed.sets.size).toBe(0);
    expect(retried.sets.get("dom")?.arena_code).toBe("dar");
    expect(standIn.requests).toHaveLength(2);
  });

  it("asks for no list when no card names a set", async () => {
    const standIn = setListStandIn([DOMINARIA]);
    const reader = setsFromScryfall({
      loadSets: standIn.loadSets,
      now: () => 0,
    });

    const read = await reader.read([]);

    expect(read.sets.size).toBe(0);
    expect(standIn.requests).toHaveLength(0);
  });
});

describe("setsFromScryfall honours the PlatformSetReader contract", () => {
  it.each(PLATFORM_SET_READER_CONTRACT)("$name", async ({ run }) => {
    await expect(
      run((held) =>
        setsFromScryfall({
          loadSets: setListStandIn(held).loadSets,
          now: () => 0,
        })
      )
    ).resolves.toBeUndefined();
  });
});
