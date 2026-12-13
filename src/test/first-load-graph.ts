/**
 * The modules a page's source reaches, for the guards that keep a part out of
 * a route's first load (I-71 slice 7,
 * docs/product/specs/i71-speed-uptime-and-recovery.md 2.1 and 2.2).
 *
 * The bundler puts what a page reaches through static imports in its first
 * load, and what it reaches only through a dynamic `import()` in a chunk of
 * its own. {@link staticGraphOf} walks the first, {@link dynamicTargetsOf}
 * lists the second.
 *
 * It reads the source. It follows `import … from`, `export … from` and a bare
 * `import "…"` to files under `src`; `import type` is erased by the build and
 * is not followed, and packages are not walked. The build's own measure is
 * `scripts/check-bundle-budget.mjs`, in CI.
 *
 * @module test/first-load-graph
 */
import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";

/** A part of a page that the page loads on demand. */
export interface OnDemandPartFiles {
  /** The module loaded on demand. */
  readonly file: string;
  /** The first-load module that loads it. */
  readonly loadedBy: string;
  /** When the page shows it. */
  readonly shown: string;
}

/** A static import or re-export that is not `import type`; group 1 is the specifier. */
const STATIC_IMPORT =
  /^\s*(?:import|export)\s+(?!type\s)(?:[^'"]*?\sfrom\s+)?["']([^"']+)["']/gm;

/** A dynamic `import("…")`; group 1 is the specifier. */
const DYNAMIC_IMPORT = /\bimport\(\s*["']([^"']+)["']\s*\)/g;

/** The specifiers `pattern` finds in `source`, in order. */
function specifiersIn(source: string, pattern: RegExp): readonly string[] {
  return [...source.matchAll(pattern)].map((match) => match[1]);
}

/** The path a specifier points at before its extension, or null for a package. */
function basePathOf(from: string, specifier: string): string | null {
  if (specifier.startsWith("@/")) return join("src", specifier.slice(2));
  if (specifier.startsWith(".")) return join(dirname(from), specifier);
  return null;
}

/** The TypeScript file a specifier names, or null for a package or another kind of file. */
function resolveSpecifier(from: string, specifier: string): string | null {
  const base = basePathOf(from, specifier);
  if (base === null) return null;
  const candidates = [
    base,
    `${base}.ts`,
    `${base}.tsx`,
    join(base, "index.ts"),
    join(base, "index.tsx"),
  ];
  return (
    candidates.find(
      (path) =>
        /\.tsx?$/.test(path) && existsSync(path) && statSync(path).isFile()
    ) ?? null
  );
}

/**
 * Every file `entry` reaches through static imports, `entry` included, with
 * its source.
 *
 * @param entry - a source file, relative to the repository root
 */
export function staticGraphOf(entry: string): ReadonlyMap<string, string> {
  const sources = new Map<string, string>();
  const pending = [entry];
  for (let file = pending.pop(); file !== undefined; file = pending.pop()) {
    if (sources.has(file)) continue;
    const source = readFileSync(file, "utf8");
    sources.set(file, source);
    const targets = specifiersIn(source, STATIC_IMPORT).map((specifier) =>
      resolveSpecifier(file, specifier)
    );
    pending.push(...targets.filter((target) => target !== null));
  }
  return sources;
}

/**
 * Every file a module of the graph loads through a dynamic `import()`.
 *
 * @param graph - what {@link staticGraphOf} returned for a page
 */
export function dynamicTargetsOf(
  graph: ReadonlyMap<string, string>
): ReadonlySet<string> {
  const targets = [...graph].flatMap(([file, source]) =>
    specifiersIn(source, DYNAMIC_IMPORT).map((specifier) =>
      resolveSpecifier(file, specifier)
    )
  );
  return new Set(targets.filter((target) => target !== null));
}
