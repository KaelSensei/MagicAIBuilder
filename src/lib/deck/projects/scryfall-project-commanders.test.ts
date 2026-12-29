// @vitest-environment node
/** A planned commander asked of Scryfall (I-113 slice 2): the real client, on the recorded answers. */
import { http, HttpResponse } from "msw";
import { afterEach, expect, it, vi } from "vitest";
import { logger } from "@/lib/logger";
import { setupMsw } from "@/test/msw";
import { scryfallStandInHandlers } from "@/test/scryfall-stand-in";
import { scryfallProjectCommanders } from "./scryfall-project-commanders";

const server = setupMsw(...scryfallStandInHandlers());
const LIGHTNING_BOLT = "4457ed35-7c10-48c8-9776-456485fdf070";

afterEach(() => {
  vi.restoreAllMocks();
});

it("reads the card by its Oracle id", async () => {
  expect(await scryfallProjectCommanders.read(LIGHTNING_BOLT)).toEqual({
    state: "served",
    card: {
      oracleId: LIGHTNING_BOLT,
      name: "Lightning Bolt",
      identity: ["R"],
      canLead: false,
    },
  });
});

it("tells a card Scryfall does not have from no answer at all", async () => {
  expect(
    await scryfallProjectCommanders.read("00000000-0000-4000-8000-000000000001")
  ).toEqual({ state: "gone" });

  const logged = vi.spyOn(logger, "error").mockReturnValue();
  server.use(
    http.post(
      "*/cards/collection",
      () => new HttpResponse(null, { status: 500 })
    )
  );
  expect(await scryfallProjectCommanders.read(LIGHTNING_BOLT)).toEqual({
    state: "unknown",
  });
  expect(logged).toHaveBeenCalledOnce();
});
