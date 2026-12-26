/**
 * The legal footer at the bottom of the deck library (I-40 requirement 2.1).
 *
 * Sociable: the real next-intl provider and the real UI store render the
 * footer and its shortcuts trigger. jsdom loads no stylesheet, so the padding
 * is read from the classes; `src/styles/safe-area.test.ts` compiles the
 * `safe-*` utilities and checks what they add.
 */
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { renderWithIntl } from "@/test/render-with-intl";
import { Footer } from "./Footer";

describe("Footer", () => {
  it.each([
    ["en", "Our methods", "/methods"],
    ["fr", "Nos méthodes", "/fr/methods"],
  ] as const)(
    "leads to how the figures are computed, in the reader's language: %s",
    (locale, name, href) => {
      renderWithIntl(<Footer />, { locale });

      expect(screen.getByRole("link", { name })).toHaveAttribute("href", href);
    }
  );

  it.each([
    ["en", "Glossary", "/help/glossary"],
    ["fr", "Glossaire", "/fr/help/glossary"],
  ] as const)(
    "leads to the glossary in the reader's language: %s",
    (locale, name, href) => {
      renderWithIntl(<Footer />, { locale });

      expect(screen.getByRole("link", { name })).toHaveAttribute("href", href);
    }
  );

  // At the end of a scroll the footer is the screen's bottom edge, so in an installed app its
  // last line keeps its 1.5rem above the home indicator.
  it("pads its bottom by the bottom safe-area inset", () => {
    renderWithIntl(<Footer />);

    expect(screen.getByRole("contentinfo")).toHaveClass("pt-6", "safe-pb-6");
  });

  it.each([
    ["en", "What’s new", "/whats-new"],
    ["fr", "Nouveautés", "/fr/whats-new"],
  ] as const)(
    "leads to the release notes in the player's language: %s",
    (locale, name, href) => {
      renderWithIntl(<Footer />, { locale });

      expect(screen.getByRole("link", { name })).toHaveAttribute("href", href);
    }
  );

  it("opens the keyboard shortcut list from its button", async () => {
    renderWithIntl(<Footer />);

    await userEvent.click(screen.getByRole("button", { name: "Shortcuts" }));

    expect(
      await screen.findByRole("dialog", { name: "Keyboard Shortcuts" })
    ).toBeVisible();
  });
});
