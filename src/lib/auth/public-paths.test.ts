/**
 * Public pages a signed-out visitor can open.
 */
import { describe, expect, it } from "vitest";
import { isPublicPagePath, stripLocalePrefix } from "@/lib/auth/public-paths";

describe("the API changelog page", () => {
  it("is public in English and in French, and nowhere below that path", () => {
    expect(isPublicPagePath("/api-changelog")).toBe(true);
    expect(isPublicPagePath(stripLocalePrefix("/fr/api-changelog"))).toBe(true);
    expect(isPublicPagePath("/api-changelog/deck-1")).toBe(false);
  });
});

describe("the help centre", () => {
  it.each(["/help", "/help/glossary", "/help/import-a-deck"])(
    "is public in English and in French: %s (I-64 requirement 3.1)",
    (path) => {
      expect(isPublicPagePath(path)).toBe(true);
      expect(isPublicPagePath(stripLocalePrefix(`/fr${path}`))).toBe(true);
    }
  );

  it("opens no page whose address only starts with the same letters", () => {
    expect(isPublicPagePath("/helpdesk")).toBe(false);
  });
});

describe("the methods page", () => {
  it("is public in English and in French, and nowhere below that path (I-34 7.1)", () => {
    expect(isPublicPagePath("/methods")).toBe(true);
    expect(isPublicPagePath(stripLocalePrefix("/fr/methods"))).toBe(true);
    expect(isPublicPagePath("/methods/draft")).toBe(false);
  });
});

describe("the install help page", () => {
  it("is public in English and in French, and nowhere below that path (I-40 slice 3)", () => {
    expect(isPublicPagePath("/install")).toBe(true);
    expect(isPublicPagePath(stripLocalePrefix("/fr/install"))).toBe(true);
    expect(isPublicPagePath("/install/deck-1")).toBe(false);
  });
});

describe("the page a deleted account lands on", () => {
  it("is public in English and in French, while the account settings are not (I-38 slice 5)", () => {
    expect(isPublicPagePath("/account-deleted")).toBe(true);
    expect(isPublicPagePath(stripLocalePrefix("/fr/account-deleted"))).toBe(
      true
    );
    expect(isPublicPagePath("/settings/account")).toBe(false);
  });
});

describe("the release notes page", () => {
  it("is public in English and in French, and nowhere below that path (I-52 requirement 1.7)", () => {
    expect(isPublicPagePath("/whats-new")).toBe(true);
    expect(isPublicPagePath(stripLocalePrefix("/fr/whats-new"))).toBe(true);
    expect(isPublicPagePath("/whats-new/deck-1")).toBe(false);
  });
});

describe("the report form", () => {
  it("is public in English and in French, and nowhere below that path (I-52 requirement 2.4)", () => {
    expect(isPublicPagePath("/report-problem")).toBe(true);
    expect(isPublicPagePath(stripLocalePrefix("/fr/report-problem"))).toBe(
      true
    );
    expect(isPublicPagePath("/report-problem/deck-1")).toBe(false);
  });

  it("does not open the reports to anyone", () => {
    expect(isPublicPagePath("/moderation/bug-reports")).toBe(false);
  });
});

describe("the player statistics page", () => {
  it("needs a session in English and in French (I-60 requirement 2.1)", () => {
    expect(isPublicPagePath("/stats")).toBe(false);
    expect(isPublicPagePath(stripLocalePrefix("/fr/stats"))).toBe(false);
  });
});

describe("the page of one Commander announcement", () => {
  it("is public in English and in French (I-48 requirement 5.3)", () => {
    expect(isPublicPagePath("/rules/changes/2026-02-09")).toBe(true);
    expect(
      isPublicPagePath(stripLocalePrefix("/fr/rules/changes/2026-02-09"))
    ).toBe(true);
  });
});

describe("the precon catalogue", () => {
  it("is public in English and in French, including a list under that path", () => {
    expect(isPublicPagePath("/precons")).toBe(true);
    expect(isPublicPagePath(stripLocalePrefix("/fr/precons"))).toBe(true);
    expect(isPublicPagePath("/precons/cmm-eldrazi")).toBe(true);
  });
});
