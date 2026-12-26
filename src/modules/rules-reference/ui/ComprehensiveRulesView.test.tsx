import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ComprehensiveRulesView } from "./ComprehensiveRulesView";
import { parseComprehensiveRules } from "@/modules/rules-reference/domain/comprehensive-rules";

/** The locale the mocked server request resolves to; each test sets it. */
const request = vi.hoisted((): { locale: "en" | "fr" } => ({ locale: "fr" }));

/**
 * A server west of UTC. The rules file states a calendar day, so the page must
 * show that day wherever the server runs: formatted in this zone without an
 * explicit UTC, "November 6, 2026" would read as November 5.
 */
const SERVER_TIME_ZONE = "America/Los_Angeles";

vi.mock("next-intl/server", async () => {
  const { createFormatter, createTranslator } = await import("next-intl");
  const { default: en } = await import("@/messages/en/rules.json");
  const { default: fr } = await import("@/messages/fr/rules.json");
  const catalogs = { en, fr };
  return {
    getTranslations: async () =>
      createTranslator({
        locale: request.locale,
        messages: { rules: catalogs[request.locale] },
        namespace: "rules",
      }),
    getFormatter: async () =>
      createFormatter({ locale: request.locale, timeZone: SERVER_TIME_ZONE }),
  };
});

vi.mock(
  import("@/i18n/navigation"),
  () => import("@/test/i18n-navigation-stub")
);

const NBSP = "\u00A0";

/**
 * A rules edition reduced to one chapter and one glossary entry, with the
 * effective date of the edition the app ships. The page loads the real file
 * through `server.ts`; the view only renders what it is given.
 */
const RULES = parseComprehensiveRules(
  [
    "Magic: The Gathering Comprehensive Rules",
    NBSP,
    "These rules are effective as of November 6, 2026.",
    NBSP,
    "Contents",
    "1. Game Concepts",
    "100. General",
    "Glossary",
    "Credits",
    "",
    "1. Game Concepts",
    NBSP,
    "100. General",
    NBSP,
    "100.1. These Magic rules apply to any Magic game.",
    NBSP,
    "100.2. See rule 100.1.",
    NBSP,
    "Glossary",
    NBSP,
    "Ability",
    "1. Text on an object that explains what that object does.",
    NBSP,
    "Credits",
  ].join("\n")
);

/** A query that matches no rule paragraph and no glossary entry. */
const UNMATCHED_QUERY = "zzqxjv";

describe("ComprehensiveRulesView", () => {
  it("renders the first chapter of the rules it is given", async () => {
    request.locale = "en";
    render(await ComprehensiveRulesView({ rules: RULES }));

    expect(
      screen.getByRole("heading", { level: 2, name: "100. General" })
    ).toBeInTheDocument();
    expect(
      screen.getByText("100.1. These Magic rules apply to any Magic game.")
    ).toBeInTheDocument();
  });

  it("states the effective date of the bundled rules in French", async () => {
    request.locale = "fr";
    render(await ComprehensiveRulesView({ rules: RULES }));

    expect(
      screen.getByText(
        "Les règles complètes officielles de Magic: The Gathering, dans leur texte anglais. En vigueur depuis le 6 novembre 2026."
      )
    ).toBeInTheDocument();
  });

  it("states the effective date of the bundled rules in English", async () => {
    request.locale = "en";
    render(await ComprehensiveRulesView({ rules: RULES }));

    expect(
      screen.getByText(
        "The official Magic: The Gathering Comprehensive Rules. Effective as of November 6, 2026."
      )
    ).toBeInTheDocument();
  });

  it("tells a French reader that no rule matches the search", async () => {
    request.locale = "fr";
    render(
      await ComprehensiveRulesView({
        rules: RULES,
        requestedQuery: UNMATCHED_QUERY,
      })
    );

    expect(
      screen.getByText(
        "Aucune règle trouvée. Le texte est en anglais : cherchez « commander » plutôt que « commandant »."
      )
    ).toBeInTheDocument();
  });

  it("tells an English reader that no rule matches the search", async () => {
    request.locale = "en";
    render(
      await ComprehensiveRulesView({
        rules: RULES,
        requestedQuery: UNMATCHED_QUERY,
      })
    );

    expect(screen.getByText("No matching rules found.")).toBeInTheDocument();
  });

  it("leads to the other rules pages and marks itself as the open one", async () => {
    request.locale = "en";
    render(await ComprehensiveRulesView({ rules: RULES }));

    expect(
      screen.getByRole("link", { name: "Game Changers & Banlist" })
    ).toHaveAttribute("href", "/rules/game-changers");
    expect(screen.getByRole("link", { name: "What changed" })).toHaveAttribute(
      "href",
      "/rules/changes"
    );
    const openTab = screen.getByText("Comprehensive Rules", {
      selector: "[aria-current=page]",
    });
    // A bar under the word, not a colour alone.
    expect(openTab).toHaveClass("border-b-2", "border-[var(--text-primary)]");
  });

  it("marks the open chapter, then the glossary, in the contents", async () => {
    request.locale = "en";
    const { unmount } = render(await ComprehensiveRulesView({ rules: RULES }));
    const contents = () =>
      within(screen.getByRole("navigation", { name: "Contents" }));

    expect(
      contents().getByRole("link", { name: "100. General" })
    ).toHaveAttribute("aria-current", "page");
    expect(
      contents().getByRole("link", { name: "Glossary" })
    ).not.toHaveAttribute("aria-current");
    unmount();

    render(
      await ComprehensiveRulesView({
        rules: RULES,
        requestedChapter: "glossary",
      })
    );
    expect(contents().getByRole("link", { name: "Glossary" })).toHaveAttribute(
      "aria-current",
      "page"
    );
    expect(
      contents().getByRole("link", { name: "100. General" })
    ).not.toHaveAttribute("aria-current");
  });

  it("opens a rule's chapter at that rule, from its address", async () => {
    request.locale = "en";
    render(
      await ComprehensiveRulesView({ rules: RULES, requestedRule: "100.2" })
    );

    const rule = document.getElementById("rule-100-2");
    expect(rule).toHaveTextContent("100.2. See rule 100.1.");
    expect(rule).toHaveAttribute("aria-current", "location");
    expect(
      screen.getByRole("link", { name: "Link to rule 100.1" })
    ).toHaveAttribute("href", "/rules/comprehensive?rule=100.1#rule-100-1");
  });

  it("links a cross-reference in a rule to that rule", async () => {
    request.locale = "en";
    render(await ComprehensiveRulesView({ rules: RULES }));

    expect(screen.getByRole("link", { name: "100.1" })).toHaveAttribute(
      "href",
      "/rules/comprehensive?rule=100.1#rule-100-1"
    );
  });

  it("links each search result to its rule", async () => {
    request.locale = "en";
    render(
      await ComprehensiveRulesView({ rules: RULES, requestedQuery: "apply" })
    );

    const results = screen.getByRole("region", { name: "Search results" });
    expect(
      within(results).getByRole("link", { name: "100.1" })
    ).toHaveAttribute("href", "/rules/comprehensive?rule=100.1#rule-100-1");
  });

  it("stacks the search on a phone and gives its field and button 44 px on touch (I-117 6.1)", async () => {
    request.locale = "fr";
    render(await ComprehensiveRulesView({ rules: RULES }));

    const button = screen.getByRole("button", {
      name: "Rechercher dans les règles",
    });
    expect(button.closest("form")).toHaveClass("flex-col", "sm:flex-row");
    expect(button).toHaveClass("[@media(pointer:coarse)]:min-h-11");
    expect(screen.getByRole("textbox")).toHaveClass(
      "[@media(pointer:coarse)]:min-h-11"
    );
  });

  it("gives the tabs of the rules pages 44 px on touch (I-117 6.1)", async () => {
    request.locale = "en";
    render(await ComprehensiveRulesView({ rules: RULES }));

    expect(screen.getByRole("link", { name: "What changed" })).toHaveClass(
      "[@media(pointer:coarse)]:pt-2.5"
    );
  });
});
