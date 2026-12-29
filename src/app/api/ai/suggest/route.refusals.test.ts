// @vitest-environment node
/**
 * What `POST /api/ai/suggest` streams of a suggestion the site's own check refuses (I-02 slice 4,
 * requirement 2.2): the facts the panel names the rule from, in the model's order, and the number
 * of entries it could not read. The real route runs with only Auth.js's `auth()` and Prisma
 * mocked; MSW serves the provider and Scryfall, and no answer comes from a real one.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { http, HttpResponse } from "msw";
import { z } from "zod";
import { anthropicMessage } from "@/lib/ai/fixtures/provider-envelopes-v1";
import { TALRAND_SUGGEST_REQUEST } from "@/lib/ai/fixtures/talrand-requests";
import { cardStanding } from "@/lib/ai/suggestion-standing";
import { processStream } from "@/lib/ai/suggestion-stream";
import { logger } from "@/lib/logger";
import {
  modelProviderServes,
  readNdjsonOnFakeClock,
  SCRYFALL_COLLECTION_URL,
  scryfallCollectionServes,
  type SentModelRequest,
} from "@/test/ai-route-msw";
import { resetAiUsageDb } from "@/test/ai-usage-db";
import { aScryfallCard } from "@/test/builders/scryfall";
import { setupMsw } from "@/test/msw";

const fake = vi.hoisted(() => ({ auth: vi.fn() }));
const db = await vi.hoisted(async () => {
  const { createAiUsageDb } = await import("@/test/ai-usage-db");
  return createAiUsageDb();
});

vi.mock(import("@/lib/auth/config"), () => ({ auth: fake.auth }));
vi.mock(import("@/lib/db/prisma"), async (importOriginal) => {
  const { stubPrisma } = await import("@/test/prisma-stub");
  return stubPrisma(await importOriginal(), {
    ...db,
    user: { findUnique: async () => ({ id: "player" }) },
    playtestSession: { findMany: async () => [] },
    $queryRaw: async () => [],
  });
});

import { POST } from "./route";

const LEGAL = { commander: "legal", modern: "legal" };
const CARDS = [
  aScryfallCard({ name: "Opt", color_identity: ["U"], legalities: LEGAL }),
  aScryfallCard({ name: "Shock", color_identity: ["R"], legalities: LEGAL }),
  aScryfallCard({
    name: "Ancestral Recall",
    color_identity: ["U"],
    legalities: { commander: "banned" },
  }),
  aScryfallCard({
    name: "Tomorrow's Drake",
    color_identity: ["U", "R"],
    legalities: { commander: "not_legal" },
    released_at: "2027-02-05",
  }),
];

const DONE = z.object({
  type: z.literal("done"),
  unreadable: z.number().optional(),
});

const suggestion = (name: string, more: object = {}) => ({
  name,
  reason: "Helps.",
  category: "draw",
  priority: "high",
  ...more,
});

let player = 0;
const sent: SentModelRequest[] = [];
const asked: string[][] = [];

describe("a suggestion the site refuses", () => {
  const server = setupMsw(scryfallCollectionServes(CARDS, asked));

  beforeEach(() => {
    player += 1;
    sent.length = 0;
    asked.length = 0;
    resetAiUsageDb(db);
    fake.auth.mockReset().mockResolvedValue({
      user: { id: `refusals-${player}` },
      expires: "2099-01-01T00:00:00.000Z",
    });
    vi.stubEnv("PLAYWRIGHT_TEST", "0");
    vi.stubEnv("ANTHROPIC_API_KEY", "test-anthropic-key");
    vi.useFakeTimers({
      now: new Date("2026-12-28T09:00:00.000Z"),
      toFake: ["setTimeout", "Date"],
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  /** The stream for a reply holding `suggestions`, and what the panel reads of it. */
  async function answerWith(
    suggestions: readonly unknown[],
    request: object = {}
  ) {
    server.use(
      modelProviderServes("https://api.anthropic.com/v1/messages", sent, () =>
        HttpResponse.json(
          anthropicMessage(
            JSON.stringify({ analysis: "Read.", suggestions, removals: [] })
          )
        )
      )
    );
    const { body, events } = await readNdjsonOnFakeClock(
      await POST(
        new Request("http://localhost/api/ai/suggest", {
          method: "POST",
          body: JSON.stringify({ ...TALRAND_SUGGEST_REQUEST, ...request }),
        })
      )
    );
    const reader = new Response(body).body?.getReader();
    if (!reader) throw new Error("No body to read.");
    const read = await processStream(reader, () => undefined);
    return {
      done: DONE.parse(events.at(-1)?.event),
      standings: read.suggestions.map((card) => [
        card.name,
        cardStanding(card, null).reasons,
      ]),
      read,
    };
  }

  it("arrives in the model's place, with every rule that refuses it", async () => {
    const { standings } = await answerWith([
      suggestion("Shock"),
      suggestion("Opt"),
      suggestion("Drake Hatchery"),
      suggestion("Ancestral Recall"),
      suggestion("Tomorrow's Drake"),
    ]);

    expect(standings).toEqual([
      ["Shock", [{ kind: "colorIdentity" }]],
      ["Opt", []],
      ["Drake Hatchery", [{ kind: "unknownCard" }]],
      ["Ancestral Recall", [{ kind: "banned", format: "commander" }]],
      [
        "Tomorrow's Drake",
        [
          { kind: "colorIdentity" },
          { kind: "preview", format: "commander", releasesOn: "2027-02-05" },
        ],
      ],
    ]);
  });

  it("is not called unknown or illegal when Scryfall does not answer", async () => {
    vi.spyOn(logger, "error").mockImplementation(() => undefined);
    server.use(
      http.post(
        SCRYFALL_COLLECTION_URL,
        () => new HttpResponse(null, { status: 503 })
      )
    );

    const { read } = await answerWith([
      suggestion("Shock"),
      suggestion("Drake Hatchery"),
    ]);

    expect(
      read.suggestions.map((card) => cardStanding(card, null).status)
    ).toEqual(["unverified", "unverified"]);
  });

  it("is never refused for its colours in a format without the identity rule, or without a commander", async () => {
    const modern = await answerWith([suggestion("Shock")], {
      format: "modern",
    });
    const leaderless = await answerWith([suggestion("Shock")], {
      commanderName: null,
      colorIdentity: [],
    });

    expect(modern.standings).toEqual([["Shock", []]]);
    expect(leaderless.standings).toEqual([["Shock", []]]);
    expect(leaderless.read.suggestions[0]?.claims).not.toContainEqual(
      expect.objectContaining({ source: "colour-identity-rule" })
    );
  });

  it("is looked up once, with the others", async () => {
    await answerWith([suggestion("Shock"), suggestion("Drake Hatchery")]);

    expect(asked).toEqual([["Shock", "Drake Hatchery"]]);
    expect(sent).toHaveLength(1);
  });

  it("is counted at the end of the stream when it cannot be read", async () => {
    const { done, read } = await answerWith([
      { reason: "Lost its name." },
      { name: "Shock", reason: "Lost its priority." },
      suggestion("Opt", {
        alternatives: [{ reason: "Nameless.", dimension: "budget" }],
      }),
    ]);

    expect(done.unreadable).toBe(3);
    expect(read.unreadable).toBe(3);
    expect(read.suggestions.map(({ name }) => name)).toEqual(["Opt"]);
  });

  it("leaves the end of the stream as it was when everything was read", async () => {
    const { done, read } = await answerWith([suggestion("Opt")]);

    expect(done).not.toHaveProperty("unreadable");
    expect(read.unreadable).toBeUndefined();
  });
});
