/** How a link opens the form with the page, and the form reads it back (I-52 requirement 2.2). */
import { describe, expect, it } from "vitest";
import { reportAddress } from "./report-address";
import { readReportEntry } from "./report-entry";

const EVENT_ID = "0123456789abcdef0123456789abcdef";

/** What the form reads from the address a link gave. */
function entryFrom(address: string) {
  return readReportEntry(new URL(address, "https://site.test").search);
}

describe("the address of the report form", () => {
  it("carries the page as a template, so a share token never reaches it", () => {
    const address = reportAddress({ path: "/share/abc123?x=1" });

    expect(address).not.toContain("abc123");
    expect(entryFrom(address)).toEqual({
      page: "/share/[token]",
      deckId: null,
      helpArticle: null,
      errorDigest: null,
      errorEventId: null,
    });
  });

  it("carries the deck of a deck page, for the player to attach or not", () => {
    expect(entryFrom(reportAddress({ path: "/deck/deck-1" }))).toMatchObject({
      page: "/deck/[id]",
      deckId: "deck-1",
    });
  });

  it("carries the reference codes of an error page", () => {
    const address = reportAddress({
      path: "/collection",
      errorDigest: "2338841203@E394",
      errorEventId: EVENT_ID,
    });

    expect(entryFrom(address)).toEqual({
      page: "/collection",
      deckId: null,
      helpArticle: null,
      errorDigest: "2338841203@E394",
      errorEventId: EVENT_ID,
    });
  });

  it("carries the help article the player read, and no other page's last part", () => {
    expect(
      entryFrom(reportAddress({ path: "/help/import-a-deck" }))
    ).toMatchObject({
      page: "/help/[slug]",
      helpArticle: "import-a-deck",
    });
    expect(reportAddress({ path: "/u/ada" })).not.toContain("ada");
    expect(
      entryFrom(reportAddress({ path: "/help/glossary" })).helpArticle
    ).toBeNull();
  });

  it("ignores an article the help centre does not have, or named by another page", () => {
    expect(
      readReportEntry("?page=%2Fhelp%2F%5Bslug%5D&article=ada").helpArticle
    ).toBeNull();
    expect(
      readReportEntry("?page=%2Fcollection&article=import-a-deck").helpArticle
    ).toBeNull();
  });

  it("is the bare form on the form's own page", () => {
    expect(reportAddress({ path: "/report-problem" })).toBe("/report-problem");
  });

  it("opens on its own page when it says nothing", () => {
    expect(entryFrom("/report-problem")).toEqual({
      page: "/report-problem",
      deckId: null,
      helpArticle: null,
      errorDigest: null,
      errorEventId: null,
    });
  });

  it("ignores what no link of the site writes", () => {
    const forged = new URLSearchParams({
      page: "/share/abc123",
      deck: "deck one",
      error: "a b",
      event: "not-an-event",
    });

    expect(readReportEntry(`?${forged}`)).toEqual({
      page: "/report-problem",
      deckId: null,
      helpArticle: null,
      errorDigest: null,
      errorEventId: null,
    });
  });

  it("ignores a deck on a page that shows none, a share link first of all", () => {
    expect(
      readReportEntry("?page=%2Fshare%2F%5Btoken%5D&deck=deck-1").deckId
    ).toBeNull();
  });
});
