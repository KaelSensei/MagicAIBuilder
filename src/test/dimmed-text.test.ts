// @vitest-environment node
/**
 * `--text-secondary` is already the lightest text the design allows: dimmed
 * further by an opacity, it falls under the 4.5:1 contrast that WCAG 2.2 SC
 * 1.4.3 asks of small text (4.28:1 at 70%, measured by Lighthouse on
 * 2026-12-27). A disabled control is exempt from that criterion
 * (https://www.w3.org/TR/WCAG22/#contrast-minimum).
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const SRC = join(__dirname, "..");

/** An opacity from 10 to 90 that always applies, unlike `hover:opacity-50`. */
const DIMMED = /(?:^|[\s"'`])opacity-[1-9]\d(?=[\s"'`]|$)/;

/** Quoted class lists that dim secondary text at rest. */
function dimmedClassLists(source: string): readonly string[] {
  return [...source.matchAll(/(["'`])([^"'`\n]*)\1/g)]
    .map((match) => match[2] ?? "")
    .filter(
      (classes) =>
        classes.includes("text-[var(--text-secondary)]") &&
        DIMMED.test(classes) &&
        !classes.includes("cursor-not-allowed")
    );
}

describe("secondary text", () => {
  it("is found when an opacity dims it, and not when a state does", () => {
    const dimmed = "text-xs text-[var(--text-secondary)] opacity-70";

    expect(dimmedClassLists(`<p className="${dimmed}">`)).toEqual([dimmed]);
    expect(
      dimmedClassLists('"text-[var(--text-secondary)] hover:opacity-70"')
    ).toEqual([]);
  });

  it("is never dimmed in a shipped component", () => {
    const found = readdirSync(SRC, { recursive: true, encoding: "utf8" })
      .filter((file) => /\.tsx?$/.test(file) && !/\.test\.tsx?$/.test(file))
      .flatMap((file) =>
        dimmedClassLists(readFileSync(join(SRC, file), "utf8")).map(
          (classes) => `${file}: ${classes}`
        )
      );

    expect(found).toEqual([]);
  });
});
