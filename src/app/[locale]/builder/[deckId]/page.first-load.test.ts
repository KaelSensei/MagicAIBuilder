/**
 * The builder's first load leaves out what the builder shows only after a
 * click or below its first screen (I-71 slice 7,
 * docs/product/specs/i71-speed-uptime-and-recovery.md 2.1 and 2.2).
 * `perf-budgets.json` caps the route's first-load JavaScript; each part in
 * {@link ON_DEMAND} is loaded through its slot's `onDemandPart`, a dynamic
 * `import()`, in a chunk of its own that arrives after the page's own.
 *
 * This guard walks the static imports from the builder page, the ones the
 * bundler puts in the first load, and holds that each part is reached only
 * through a dynamic `import()`. One static import of a part, anywhere on the
 * way, would put it back in the first load and fail no other unit test; the
 * build's own measure is `scripts/check-bundle-budget.mjs`, in CI.
 *
 * It reads the source. It follows `import … from`, `export … from` and a bare
 * `import "…"` to files under `src`; `import type` is erased by the build and
 * is not followed, and packages are not walked.
 *
 * It walks from the page only, not from `src/app/[locale]/layout.tsx` and its
 * providers, which are in the route's first load too: nothing there imports
 * these parts today, and the layouts' bytes are left to
 * `check-bundle-budget.mjs`.
 */
import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { describe, expect, it } from "vitest";

const PAGE = "src/app/[locale]/builder/[deckId]/page.tsx";

/** A part of the builder that it loads on demand. */
interface OnDemandPart {
  /** The module loaded on demand. */
  readonly file: string;
  /** The first-load module that loads it. */
  readonly loadedBy: string;
  /** When the builder shows it. */
  readonly shown: string;
}

const ON_DEMAND: readonly OnDemandPart[] = [
  {
    file: "src/components/deck/BracketAuditDialog.tsx",
    loadedBy: "src/components/deck/BracketAuditDialogSlot.tsx",
    shown: "after a press on the bracket badge's audit button",
  },
  {
    file: "src/components/deck/ExportModal.tsx",
    loadedBy: "src/components/deck/ExportModalSlot.tsx",
    shown:
      "after the player asks for an export (the Export button, or Ctrl/Cmd+E)",
  },
  {
    file: "src/components/deck/ManaBaseCheckPanel.tsx",
    loadedBy: "src/components/deck/ManaBaseCheckPanelSlot.tsx",
    shown: "in the Stats panel, below its first screen",
  },
];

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

/** Every file the entry reaches through static imports, the entry included, with its source. */
function staticGraphOf(entry: string): ReadonlyMap<string, string> {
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

/** Every file a module of the graph loads through a dynamic `import()`. */
function dynamicTargetsOf(
  graph: ReadonlyMap<string, string>
): ReadonlySet<string> {
  const targets = [...graph].flatMap(([file, source]) =>
    specifiersIn(source, DYNAMIC_IMPORT).map((specifier) =>
      resolveSpecifier(file, specifier)
    )
  );
  return new Set(targets.filter((target) => target !== null));
}

describe("the builder page's first load", () => {
  const firstLoad = staticGraphOf(PAGE);
  const parts = ON_DEMAND.map((part) => part.file);

  it("reaches no part it shows on demand through a static import", () => {
    expect(parts.filter((part) => firstLoad.has(part))).toEqual([]);
  });

  it("loads each of those parts through a dynamic import", () => {
    const loadedOnDemand = dynamicTargetsOf(firstLoad);
    expect(parts.filter((part) => !loadedOnDemand.has(part))).toEqual([]);
  });

  it("holds each module that loads one of those parts", () => {
    const loaders = ON_DEMAND.map((part) => part.loadedBy);
    expect(loaders.filter((loader) => !firstLoad.has(loader))).toEqual([]);
  });
});
