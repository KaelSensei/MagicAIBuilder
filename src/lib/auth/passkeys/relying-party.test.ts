/** Which address passkeys are made for, from the configuration alone. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { SITE_ORIGIN } from "@/lib/site-origin";
import { relyingParty } from "./relying-party";

afterEach(() => vi.unstubAllEnvs());

describe("relyingParty", () => {
  it.each([
    [
      "production without a base URL",
      { NODE_ENV: "production", VERCEL_ENV: "production" },
      SITE_ORIGIN,
    ],
    [
      "production on a domain of its own",
      { NODE_ENV: "production", NEXT_PUBLIC_BASE_URL: "https://decks.test/" },
      "https://decks.test",
    ],
    ["a local run", { NODE_ENV: "development" }, "http://localhost:3000"],
    [
      "a local run on another port",
      {
        NODE_ENV: "development",
        NEXT_PUBLIC_BASE_URL: "http://localhost:4000",
      },
      "http://localhost:4000",
    ],
  ])("is the site's own address in %s", (_name, env, origin) => {
    vi.stubEnv("NEXT_PUBLIC_BASE_URL", undefined);
    vi.stubEnv("VERCEL_ENV", undefined);
    for (const [name, value] of Object.entries(env)) vi.stubEnv(name, value);

    expect(relyingParty()).toEqual({ id: new URL(origin).hostname, origin });
  });

  it.each([
    ["on a Vercel preview", { VERCEL_ENV: "preview" }],
    ["for a base URL that is none", { NEXT_PUBLIC_BASE_URL: "decks.test" }],
  ])("is nobody %s", (_name, env) => {
    vi.stubEnv("NODE_ENV", "production");
    for (const [name, value] of Object.entries(env)) vi.stubEnv(name, value);

    expect(relyingParty()).toBeNull();
  });
});
