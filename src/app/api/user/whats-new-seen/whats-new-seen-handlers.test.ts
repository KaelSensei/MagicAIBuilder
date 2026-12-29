// @vitest-environment node
/**
 * What `GET` and `POST /api/user/whats-new-seen` answer, with the real rules on
 * an in-memory store (I-52 slice 7).
 *
 * The 401 of a guest is also pinned, with every other route's, by
 * `src/app/api/route-policy.test.ts`.
 */
import { NextResponse } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { logger } from "@/lib/logger";
import type { SeenReleaseStore } from "@/lib/whats-new/seen-release-store";
import { inMemorySeenReleaseStore } from "@/lib/whats-new/testing/in-memory-seen-release-store";
import {
  whatsNewSeenHandlers,
  type WhatsNewSeenPorts,
} from "./whats-new-seen-handlers";

const RELEASES = [
  { version: "0.3.0", releasedOn: "2026-12-26" },
  { version: "0.2.0", releasedOn: "2026-12-25" },
  { version: "0.1.0", releasedOn: "2026-03-20" },
];
const NOW = new Date("2026-12-27T09:00:00.000Z");

/** Joined the day 0.2.0 came out. */
const ADA = {
  id: "ada",
  createdAt: new Date("2026-12-25T09:00:00.000Z"),
  onboardingDone: true,
};

let store: SeenReleaseStore;

beforeEach(() => {
  store = inMemorySeenReleaseStore().store;
});

function handlers(ports: Partial<WhatsNewSeenPorts> = {}) {
  return whatsNewSeenHandlers({
    requireAuth: async () => ({ session: { user: ADA } }),
    store,
    releases: RELEASES,
    now: () => NOW,
    ...ports,
  });
}

function post(body: unknown, ports?: Partial<WhatsNewSeenPorts>) {
  return handlers(ports).POST(
    new Request("http://localhost/api/user/whats-new-seen", {
      method: "POST",
      body: typeof body === "string" ? body : JSON.stringify(body),
    })
  );
}

const newVersions = async (): Promise<unknown> =>
  (await handlers().GET()).json();

describe("what is new for a player", () => {
  it("is what came out since they joined, for them alone and kept by no cache", async () => {
    const answer = await handlers().GET();

    expect(answer.status).toBe(200);
    expect(await answer.json()).toEqual({ newVersions: ["0.3.0"] });
    expect(answer.headers.get("Cache-Control")).toBe("private, no-store");
  });

  it("stays new until the page says that it showed it, then is no longer", async () => {
    await newVersions();
    expect(await newVersions()).toEqual({ newVersions: ["0.3.0"] });

    const answer = await post({ version: "0.3.0" });

    expect(answer.status).toBe(204);
    expect(await newVersions()).toEqual({ newVersions: [] });
  });

  it("keeps a release the page did not show, because it was open since before", async () => {
    await post({ version: "0.2.0" });

    expect(await newVersions()).toEqual({ newVersions: ["0.3.0"] });
  });

  it("does not come back when an older tab reports after a newer one", async () => {
    await post({ version: "0.3.0" });
    await post({ version: "0.1.0" });

    expect(await newVersions()).toEqual({ newVersions: [] });
  });

  it("is nothing before the migration, when the server cannot tell", async () => {
    store = { read: async () => null, markSeen: async () => {} };

    expect(await newVersions()).toEqual({ newVersions: [] });
  });
});

describe("a report the server refuses", () => {
  it.each([
    ["no JSON", "{"],
    ["no version", {}],
    ["a version that is no text", { version: 3 }],
    ["a version this site never had", { version: "9.9.9" }],
    ["another field", { version: "0.3.0", seenAt: "2099-01-01" }],
  ])("has %s: 400, and nothing is kept", async (_name, body) => {
    expect((await post(body)).status).toBe(400);
    expect(await newVersions()).toEqual({ newVersions: ["0.3.0"] });
  });

  it("comes from a guest: 401", async () => {
    const guest: Partial<WhatsNewSeenPorts> = {
      requireAuth: async () => ({
        error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
      }),
    };

    expect((await handlers(guest).GET()).status).toBe(401);
    expect((await post({ version: "0.3.0" }, guest)).status).toBe(401);
  });
});

describe("a store that fails", () => {
  it("answers 500 without its detail, and logs it", async () => {
    const logged = vi.spyOn(logger, "error").mockImplementation(() => {});
    const down = async () => {
      throw new Error("connection to 10.0.0.1 refused");
    };
    const ports = { store: { read: down, markSeen: down } };

    for (const answer of [
      await handlers(ports).GET(),
      await post({ version: "0.3.0" }, ports),
    ]) {
      expect(answer.status).toBe(500);
      expect(await answer.text()).not.toContain("10.0.0.1");
    }
    expect(logged).toHaveBeenCalledTimes(2);
    logged.mockRestore();
  });
});
