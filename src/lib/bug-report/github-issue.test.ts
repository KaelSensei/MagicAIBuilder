/** The addresses of the public issues (I-52 requirement 3.7). */
import { describe, expect, it } from "vitest";
import { issueAddress, issueNumberOf, newIssueAddress } from "./github-issue";

const REPOSITORY = "https://github.com/KaelSensei/MagicAIBuilder";

describe("GitHub's form for a new issue", () => {
  it("opens with the moderator's title and summary, and no other field", () => {
    const address = new URL(
      newIssueAddress({ title: "Empty curve", summary: "A & B\n#1 é" }) ?? ""
    );

    expect(address.origin + address.pathname).toBe(`${REPOSITORY}/issues/new`);
    expect([...address.searchParams]).toEqual([
      ["title", "Empty curve"],
      ["body", "A & B\n#1 é"],
    ]);
  });

  it("is refused past 8,000 characters, counted as the address writes them", () => {
    const fixed = newIssueAddress({ title: "T", summary: "" })?.length ?? 0;
    const room = 8000 - fixed;

    expect(
      newIssueAddress({ title: "T", summary: "a".repeat(room) })
    ).toHaveLength(8000);
    expect(
      newIssueAddress({ title: "T", summary: "a".repeat(room + 1) })
    ).toBeNull();
    // "é" takes six characters of an address.
    expect(
      newIssueAddress({ title: "T", summary: "é".repeat(room / 5) })
    ).toBeNull();
  });
});

describe("the address of an issue", () => {
  it.each([
    [issueAddress(42), 42],
    [`  ${REPOSITORY}/issues/42/ `, 42],
    [`${REPOSITORY}/issues/42#issuecomment-1`, 42],
    ["https://github.com/kaelsensei/magicaibuilder/issues/42?x=1", 42],
    [`${REPOSITORY}/issues/999999999`, 999_999_999],
  ])("%s names the issue %s", (address, issueNumber) => {
    expect(issueNumberOf(address)).toBe(issueNumber);
  });

  it.each([
    "",
    "42",
    `${REPOSITORY}/issues/`,
    `${REPOSITORY}/issues/0`,
    `${REPOSITORY}/issues/new`,
    `${REPOSITORY}/issues/42abc`,
    `${REPOSITORY}/issues/9999999999`,
    `${REPOSITORY}/pull/42`,
    "https://github.com/someone/else/issues/42",
    "https://github.com.example.org/KaelSensei/MagicAIBuilder/issues/42",
    "https://github-com/KaelSensei/MagicAIBuilder/issues/42",
    "http://github.com/KaelSensei/MagicAIBuilder/issues/42",
    "javascript:alert(1)",
  ])("%s names none", (address) => {
    expect(issueNumberOf(address)).toBeNull();
  });
});
