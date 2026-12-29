// @vitest-environment node
/**
 * One visit to a gift link (I-56 slice 3): what is counted, what a failure answers, and what is
 * logged. The scenarios are numbered in the spec, under "Scenarios (slice 3)".
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { logger } from "@/lib/logger";
import type { GiftPage, ReadGiftPage } from "./gift-page";
import { makeGiftVisit, type GiftVisitPorts } from "./gift-page-visit";

const TOKEN = "secret-token";
const PAGE: GiftPage = {
  gifts: [],
  total: 0,
  page: 1,
  pageCount: 1,
  showPrices: true,
};
const headers = new Headers({ "x-real-ip": "198.51.100.7" });
const reads =
  (page: GiftPage | null): ReadGiftPage =>
  async () =>
    page;

const visit = (
  ports: Partial<GiftVisitPorts>,
  asked: { readonly token?: string; readonly page?: unknown } = {}
) =>
  makeGiftVisit({
    read: reads(PAGE),
    spend: async () => ({ allowed: true }),
    ...ports,
  })({ token: TOKEN, page: undefined, headers, ...asked });

const heard = () => {
  const said: unknown[] = [];
  for (const level of ["warn", "error"] as const) {
    vi.spyOn(logger, level).mockImplementation((...line) => {
      said.push(line);
    });
  }
  return said;
};
afterEach(() => vi.restoreAllMocks());

describe("a visit to a gift link", () => {
  it("opens the page of a link that is on, and none for another (2)", async () => {
    expect(await visit({})).toEqual({ kind: "open", page: PAGE });
    expect(await visit({ read: reads(null) })).toEqual({ kind: "none" });
  });

  it.each([
    [undefined, 1],
    ["1", 1],
    ["12", 12],
    ["9999", 9999],
    ["0", 1],
    ["-3", 1],
    ["2.5", 1],
    ["two", 1],
    ["99999", 1],
    [["2"], 1],
  ])("reads ?page=%j as part %i (4)", async (page, part) => {
    const asked: number[] = [];
    await visit(
      {
        read: async (_token, nth) => {
          asked.push(nth);
          return PAGE;
        },
      },
      { page }
    );
    expect(asked).toEqual([part]);
  });

  it("counts every visit by address, before it looks at the link (7)", async () => {
    const counted: string[] = [];
    const read = vi.fn(reads(null));
    const tooMany = {
      read,
      spend: async (address: string) => {
        counted.push(address);
        return { allowed: false, retryAfterMs: 1_000 };
      },
    } as const;
    expect(await visit(tooMany)).toEqual({ kind: "busy" });
    expect(await visit(tooMany, { token: "not a token" })).toEqual({
      kind: "busy",
    });
    expect(counted).toEqual(["198.51.100.7", "198.51.100.7"]);
    expect(read).not.toHaveBeenCalled();
  });

  it("answers as for a link that does not exist before the table does (8)", async () => {
    const said = heard();
    const missing = Object.assign(new Error("no table"), { code: "P2021" });
    expect(await visit({ read: () => Promise.reject(missing) })).toEqual({
      kind: "none",
    });
    expect(said).toEqual([]);
  });

  it("logs a failure that is no error either", async () => {
    const said = heard();
    await visit({ read: () => Promise.reject(TOKEN) });
    expect(said).toEqual([
      ["A gift page was not read: unknown", "/wishlist/[token]"],
    ]);
  });

  it("logs another failure without the token, and answers the same (2)", async () => {
    const said = heard();
    const failure = new TypeError(`Invalid where: { shareToken: "${TOKEN}" }`);
    expect(await visit({ read: () => Promise.reject(failure) })).toEqual({
      kind: "none",
    });
    expect(said).toEqual([
      ["A gift page was not read: TypeError", "/wishlist/[token]"],
    ]);
  });
});
