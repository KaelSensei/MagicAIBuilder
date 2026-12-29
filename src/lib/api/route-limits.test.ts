import { readFileSync, readdirSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { describe, expect, it } from "vitest";
import { RATE_LIMITS } from "@/lib/rate-limit/limits";
import { limitsOf, routeLimitGaps, type RouteOnDisk } from "./route-limit-gaps";
import {
  HTTP_VERBS,
  ROUTE_LIMITS,
  type HttpVerb,
  type RouteLimits,
} from "./route-limits";

const SUGGEST = {
  "ai/suggest": { POST: { kind: "limited", limits: ["ai-suggest"] } },
} as const satisfies RouteLimits;
const SUGGEST_FILE: RouteOnDisk = {
  route: "ai/suggest",
  verbs: ["POST"],
  checkedLimits: ["ai-suggest"],
};
const NOTES_FILE: RouteOnDisk = {
  route: "notes",
  verbs: ["GET", "POST"],
  checkedLimits: [],
};

describe("routeLimitGaps", () => {
  it("accepts a limited verb, an open read and a write that is open for a reason", () => {
    const declared: RouteLimits = {
      ...SUGGEST,
      notes: {
        GET: { kind: "open-read" },
        POST: { kind: "open-write", why: "a reason" },
      },
    };

    expect(routeLimitGaps([SUGGEST_FILE, NOTES_FILE], declared)).toEqual([]);
  });

  it("reports each verb of a route the registry does not declare", () => {
    expect(routeLimitGaps([NOTES_FILE], {})).toEqual([
      { kind: "missing-declaration", route: "notes", verb: "GET" },
      { kind: "missing-declaration", route: "notes", verb: "POST" },
    ]);
  });

  it("reports a write declared open as if it were a read", () => {
    const declared: RouteLimits = {
      notes: { GET: { kind: "open-read" }, POST: { kind: "open-read" } },
    };

    expect(routeLimitGaps([NOTES_FILE], declared)).toEqual([
      { kind: "write-without-reason", route: "notes", verb: "POST" },
    ]);
  });

  it("reports a declared verb that is gone, with or without its file", () => {
    const gone = { kind: "unknown-verb", route: "ai/suggest", verb: "POST" };

    expect(routeLimitGaps([], SUGGEST)).toEqual([gone]);
    expect(routeLimitGaps([{ ...SUGGEST_FILE, verbs: [] }], SUGGEST)).toEqual([
      gone,
    ]);
  });

  it("reports a limit the file checks and does not declare, and the reverse", () => {
    const file = { ...SUGGEST_FILE, checkedLimits: ["ai-build"] };

    expect(routeLimitGaps([file], SUGGEST)).toEqual([
      { kind: "limit-not-declared", route: "ai/suggest", limit: "ai-build" },
      {
        kind: "declared-limit-not-checked",
        route: "ai/suggest",
        limit: "ai-suggest",
      },
    ]);
  });
});

const SRC = join(process.cwd(), "src");
const API_DIR = join(SRC, "app", "api");

const PASSWORD_ATTEMPT = "lib/auth/password-attempt.ts";
const PASSKEY_SIGN_IN = "lib/auth/passkeys/sign-in-with-passkey.ts";
const CODE_ATTEMPT = "lib/auth/two-step/code-attempt.ts";
const PASSWORD_AND_CODE = [PASSWORD_ATTEMPT, CODE_ATTEMPT];
const API_KEY = "lib/api/authenticate.ts";
const RULE_FOR_COPY = "lib/api/rule-for-copy.ts";
/** The routes that leave a check to another module, which is read as well. */
const CHECKED_IN: Readonly<Record<string, string | readonly string[]>> = {
  "auth/[...nextauth]": [...PASSWORD_AND_CODE, PASSKEY_SIGN_IN],
  "user/password": PASSWORD_AND_CODE,
  "community/card-packages/[packageId]/apply": RULE_FOR_COPY,
  "decks/[id]/fork": RULE_FOR_COPY,
  "user/profile": PASSWORD_AND_CODE,
  "user/reauth": PASSWORD_AND_CODE,
  "user/two-step": [...PASSWORD_AND_CODE, "app/api/user/two-step/route.ts"],
  "v1/collection": API_KEY,
  "v1/decks": API_KEY,
  "v1/decks/[id]": API_KEY,
};

function routeFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return routeFiles(path);
    return entry.name === "route.ts" || entry.name === "route.tsx"
      ? [path]
      : [];
  });
}

function exportedVerbs(source: string): HttpVerb[] {
  const exported = [
    ...source.matchAll(/export\s+(?:async\s+)?(?:function|const)\s+(\w+)/g),
    ...source.matchAll(/export\s+(?:const\s+)?\{([^}]*)\}/g),
  ].flatMap((match) => match[1].split(",").map((name) => name.trim()));
  return HTTP_VERBS.filter((verb) => exported.includes(verb));
}

function checkedLimits(source: string): string[] {
  const names = /(?:checkRateLimit\(\s*|RATE_LIMITS\[)"([\w-]+)"/g;
  return [...source.matchAll(names)].map((match) => match[1]);
}

function routesOnDisk(): RouteOnDisk[] {
  return routeFiles(API_DIR).map((file) => {
    const route = relative(API_DIR, file).split(sep).slice(0, -1).join("/");
    const source = readFileSync(file, "utf8");
    const helpers = [CHECKED_IN[route] ?? []].flat();
    const checkedElsewhere = helpers
      .map((helper) => readFileSync(join(SRC, helper), "utf8"))
      .join("");
    return {
      route,
      verbs: exportedVerbs(source),
      checkedLimits: checkedLimits(source + checkedElsewhere),
    };
  });
}

describe("ROUTE_LIMITS", () => {
  it("declares every verb of every API route, and the limits each file checks", () => {
    expect(routeLimitGaps(routesOnDisk(), ROUTE_LIMITS)).toEqual([]);
  });

  // `gift-page` is a page's: `gift-page-visit.test.ts` holds it.
  it("spends every limit there is, but those that are no API route's", () => {
    const spent = new Set(Object.values(ROUTE_LIMITS).flatMap(limitsOf));
    const unspent = Object.keys(RATE_LIMITS).filter(
      (name) => !new Set<string>(spent).has(name)
    );

    expect(unspent).toEqual(["gift-page", "spellbook-upstream"]);
  });

  it("counts every limited write for all instances, but the cached combo lookup", () => {
    const writes = Object.values(ROUTE_LIMITS).flatMap(
      ({ GET: _read, ...rest }) => limitsOf(rest)
    );
    const perInstance = writes.filter(
      (name) => RATE_LIMITS[name].tier === "instance"
    );

    expect(perInstance).toEqual(["combos"]);
  });
});
