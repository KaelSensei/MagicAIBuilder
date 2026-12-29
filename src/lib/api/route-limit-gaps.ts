/**
 * Reads the rate limits the API routes declare, and compares them with the route files.
 *
 * Shared kernel, pure. The test beside `route-limits.ts` reads the files and
 * fails on any gap.
 *
 * @module api/route-limit-gaps
 */
import type { RateLimitName } from "@/lib/rate-limit/limits";
import { HTTP_VERBS, type HttpVerb, type RouteLimits } from "./route-limits";

/** A route file as the inventory read it. */
export interface RouteOnDisk {
  readonly route: string;
  readonly verbs: readonly HttpVerb[];
  /** The limits the file checks, or the module it leaves that to. */
  readonly checkedLimits: readonly string[];
}

/** One way the declaration and the route files disagree. */
export type RouteLimitGap =
  | {
      readonly kind:
        "missing-declaration" | "unknown-verb" | "write-without-reason";
      readonly route: string;
      readonly verb: HttpVerb;
    }
  | {
      readonly kind: "limit-not-declared" | "declared-limit-not-checked";
      readonly route: string;
      readonly limit: string;
    };

/** The limits a route declares over all its verbs, each once. */
export function limitsOf(verbs: RouteLimits[string]): readonly RateLimitName[] {
  const limits = declaredVerbs(verbs).flatMap((verb) => {
    const declaration = verbs[verb];
    return declaration?.kind === "limited" ? declaration.limits : [];
  });
  return [...new Set(limits)];
}

/** The verbs a route declares, reads first. */
export function declaredVerbs(verbs: RouteLimits[string]): readonly HttpVerb[] {
  return HTTP_VERBS.filter((verb) => verbs[verb] !== undefined);
}

/**
 * Where the declaration and the route files disagree.
 *
 * @param routes - the route files on disk
 * @param declared - the declaration, usually `ROUTE_LIMITS`
 * @returns the gaps, in the order of the files, then the declarations with no file
 */
export function routeLimitGaps(
  routes: readonly RouteOnDisk[],
  declared: RouteLimits
): readonly RouteLimitGap[] {
  const onDisk = new Map(routes.map((file) => [file.route, file.verbs]));
  return [
    ...routes.flatMap((file) => [
      ...verbGaps(file, declared),
      ...limitGaps(file, declared),
    ]),
    ...Object.entries(declared).flatMap(([route, verbs]) =>
      declaredVerbs(verbs)
        .filter((verb) => !onDisk.get(route)?.includes(verb))
        .map((verb) => ({ kind: "unknown-verb", route, verb }) as const)
    ),
  ];
}

function verbGaps(
  { route, verbs }: RouteOnDisk,
  declared: RouteLimits
): readonly RouteLimitGap[] {
  return verbs.flatMap((verb): readonly RouteLimitGap[] => {
    const declaration = declared[route]?.[verb];
    if (!declaration) return [{ kind: "missing-declaration", route, verb }];
    return verb !== "GET" && declaration.kind === "open-read"
      ? [{ kind: "write-without-reason", route, verb }]
      : [];
  });
}

function limitGaps(
  { route, checkedLimits }: RouteOnDisk,
  declared: RouteLimits
): readonly RouteLimitGap[] {
  const expected = new Set<string>(limitsOf(declared[route] ?? {}));
  const checked = new Set(checkedLimits);
  return [
    ...[...checked]
      .filter((limit) => !expected.has(limit))
      .map((limit) => ({ kind: "limit-not-declared", route, limit }) as const),
    ...[...expected]
      .filter((limit) => !checked.has(limit))
      .map(
        (limit) =>
          ({ kind: "declared-limit-not-checked", route, limit }) as const
      ),
  ];
}
