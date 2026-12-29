// @vitest-environment node
/** What the projection's table may hold, read from the schema (I-75 6.4). */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const schema = readFileSync("prisma/schema.prisma", "utf8");

/** The columns of a model: the lines that name a field, relations included. */
function columnsOf(model: string): readonly string[] {
  const body = new RegExp(`^model ${model} \\{([^}]*)\\}`, "m").exec(schema);
  return (body?.[1] ?? "")
    .split("\n")
    .flatMap((line) => /^ {2}(\w+)/.exec(line)?.[1] ?? []);
}

describe("the PublicDeckSearch table", () => {
  it("holds public facts of the deck only", () => {
    const columns = columnsOf("PublicDeckSearch");

    expect(columns).toContain("deckId");
    for (const secret of [
      "budget",
      "manualBracket",
      "tags",
      "folderId",
      "shareToken",
      "notes",
      "description",
      "ownerName",
    ]) {
      expect(columns).not.toContain(secret);
    }
  });

  it("lists a public deck unless its owner opts out, until D-84 says otherwise", () => {
    expect(schema).toMatch(/listedInSearch\s+Boolean\s+@default\(true\)/);
  });
});
