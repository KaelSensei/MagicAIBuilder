// @vitest-environment node
/**
 * What `GET` and `PUT /api/user/help-panels` answer, with the real rules on an
 * in-memory store (I-64 slice 8, requirement 5.3).
 *
 * The 401 of a guest is also pinned, with every other route's, by
 * `src/app/api/route-policy.test.ts`.
 */
import { NextResponse } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PanelDismissalStore } from "@/lib/help/panel-dismissal-store";
import { inMemoryPanelDismissalStore } from "@/lib/help/testing/in-memory-panel-dismissal-store";
import { logger } from "@/lib/logger";
import {
  helpPanelsHandlers,
  type HelpPanelsPorts,
} from "./help-panels-handlers";

const ADA = {
  id: "ada",
  createdAt: new Date("2026-12-25T09:00:00.000Z"),
  onboardingDone: true,
};

let store: PanelDismissalStore;

beforeEach(() => {
  store = inMemoryPanelDismissalStore().store;
});

function handlers(ports: Partial<HelpPanelsPorts> = {}) {
  return helpPanelsHandlers({
    requireAuth: async () => ({ session: { user: ADA } }),
    store,
    ...ports,
  });
}

function put(body: unknown, ports?: Partial<HelpPanelsPorts>) {
  return handlers(ports).PUT(
    new Request("http://localhost/api/user/help-panels", {
      method: "PUT",
      body: typeof body === "string" ? body : JSON.stringify(body),
    })
  );
}

const dismissed = async (): Promise<unknown> => (await handlers().GET()).json();

describe("the help panels of an account", () => {
  it("are all shown at first, in an answer no cache keeps", async () => {
    const answer = await handlers().GET();

    expect(answer.status).toBe(200);
    expect(await answer.json()).toEqual({ dismissed: [] });
    expect(answer.headers.get("Cache-Control")).toBe("private, no-store");
  });

  it("stay away once dismissed, until they are asked for again", async () => {
    const dismissal = await put({ dismiss: "collection" });
    expect(dismissal.status).toBe(200);
    expect(await dismissal.json()).toEqual({ kept: true });
    expect(await dismissed()).toEqual({ dismissed: ["collection"] });

    expect(await (await put({ showAgain: true })).json()).toEqual({
      kept: true,
    });
    expect(await dismissed()).toEqual({ dismissed: [] });
  });

  it.each([
    ["a panel the site does not have", { dismiss: "decks" }],
    ["two orders at once", { dismiss: "collection", showAgain: true }],
    ["no order", {}],
    ["words that are not JSON", "{"],
  ])("refuse %s, and change nothing", async (_name, body) => {
    expect((await put(body)).status).toBe(400);
    expect(await dismissed()).toEqual({ dismissed: [] });
  });

  it("say that nothing is known or kept before the migration", async () => {
    const noTable: PanelDismissalStore = {
      read: async () => null,
      dismiss: async () => false,
      showAgain: async () => false,
    };

    const read = await handlers({ store: noTable }).GET();
    expect(await read.json()).toEqual({ dismissed: null });
    const write = await put({ dismiss: "collection" }, { store: noTable });
    expect(write.status).toBe(200);
    expect(await write.json()).toEqual({ kept: false });
  });

  it("are not told to a guest", async () => {
    const requireAuth = async () => ({
      error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    });

    expect((await handlers({ requireAuth }).GET()).status).toBe(401);
    expect((await put({ showAgain: true }, { requireAuth })).status).toBe(401);
  });

  it("answer 500, and log it, when the database fails", async () => {
    vi.spyOn(logger, "error").mockImplementation(() => undefined);
    const fails = async () => {
      throw new Error("down");
    };
    const down = { read: fails, dismiss: fails, showAgain: fails };

    expect((await handlers({ store: down }).GET()).status).toBe(500);
    expect((await put({ showAgain: true }, { store: down })).status).toBe(500);
    expect(logger.error).toHaveBeenCalledTimes(2);
  });
});
