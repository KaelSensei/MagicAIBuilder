/**
 * The owner takes their deck's embed code from the builder's share menu (I-36
 * requirement 2.1), where the deck may still be private.
 *
 * Sociable: the real popover, dialogs and catalogs. MSW answers
 * `GET /api/decks/[id]`, which says whether the deck is public now, whatever
 * the builder's own switch did since the page loaded.
 */
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import { setupMsw } from "@/test/msw";
import { renderWithProviders, type TestLocale } from "@/test/render";
import { SharePopover } from "./SharePopover";

describe("the embed code in the share menu", () => {
  let answer: () => Response;
  setupMsw(http.get("/api/decks/deck-1", () => answer()));

  beforeEach(() => {
    answer = () => HttpResponse.json({ name: "Superfriends", isPublic: true });
  });

  async function openEmbed(locale: TestLocale = "en") {
    const user = userEvent.setup();
    const fr = locale === "fr";
    renderWithProviders(
      <SharePopover deckId="deck-1" initialShareEnabled={false} />,
      { locale }
    );
    await user.click(
      screen.getByRole("button", { name: fr ? "Partager" : "Share" })
    );
    // The menu's panel is loaded on this first press.
    await user.click(
      await screen.findByRole("button", {
        name: fr ? "Intégrer ce deck" : "Embed this deck",
      })
    );
    // The dialog's code replaces its loading window, so each test reads the page.
    await screen.findByRole("dialog", {
      name: fr ? "Intégrer ce deck" : "Embed this deck",
    });
    return user;
  }

  it("gives the code of a public deck, in place of the menu", async () => {
    await openEmbed();

    const code = await screen.findByRole<HTMLTextAreaElement>("textbox", {
      name: "Code to paste",
    });
    expect(code.value).toContain("/embed/deck/deck-1?theme=auto&amp;lang=en");
    expect(code.value).toContain('title="Superfriends, a Magic deck');
    expect(
      screen.queryByRole("dialog", { name: "Share deck" })
    ).not.toBeInTheDocument();
  });

  it("says a private deck has to be public first, and gives no code", async () => {
    answer = () => HttpResponse.json({ name: "Superfriends", isPublic: false });
    await openEmbed("fr");

    expect(await screen.findByText(/Ce deck est privé/)).toBeInTheDocument();
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  });

  it("says when the deck could not be read, and tries again", async () => {
    answer = () => HttpResponse.json({ error: "down" }, { status: 500 });
    const user = await openEmbed();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "This could not load."
    );
    answer = () => HttpResponse.json({ name: "Superfriends", isPublic: true });
    await user.click(screen.getByRole("button", { name: "Try again" }));

    expect(
      await screen.findByRole("textbox", { name: "Code to paste" })
    ).toBeInTheDocument();
  });

  it("gives the focus back to the Share button when it closes", async () => {
    const user = await openEmbed();
    await screen.findByRole("textbox");

    await user.keyboard("{Escape}");

    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
    );
    expect(screen.getByRole("button", { name: "Share" })).toHaveFocus();
  });
});
