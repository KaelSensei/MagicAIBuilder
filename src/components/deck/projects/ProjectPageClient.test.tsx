/**
 * One deck project as its owner uses it (I-113 slice 2). Sociable: the real page, hook, requests and
 * catalogs, on the real handlers over an in-memory store.
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useToastStore } from "@/hooks/useToast";
import { AppRouter } from "@/test/app-router";
import { setupMsw } from "@/test/msw";
import { renderWithProviders, type TestLocale } from "@/test/render";
import { ProjectPageClient } from "./ProjectPageClient";
import {
  BLINK,
  projectMswHandlers,
  projectServer,
  SKIES,
  TALRAND,
  type ProjectServer,
} from "@/test/deck-project-server";

const push = vi.fn<(href: string) => void>();

let server: ProjectServer;
const msw = setupMsw(...projectMswHandlers(() => server));
beforeEach(() => {
  server = projectServer();
  push.mockReset();
  useToastStore.setState({ toasts: [] });
});
afterEach(() => useToastStore.setState({ toasts: [] }));

async function open(id: string, locale: TestLocale = "en") {
  const user = userEvent.setup();
  renderWithProviders(
    <AppRouter push={push}>
      <ProjectPageClient id={id} />
    </AppRouter>,
    { locale }
  );
  await screen.findAllByRole("listitem");
  return user;
}
/** The slot of an identity, by its heading. */
const slot = (name: string) => {
  const card = screen.getByRole("heading", { name, level: 2 }).closest("li");
  if (card === null) throw new Error(`no slot ${name}`);
  return within(card);
};
const press = (user: UserEvent, name: string) =>
  user.click(screen.getByRole("button", { name }));
const toasts = () => useToastStore.getState().toasts.map((t) => t.message);
const decisions = async (id: string) =>
  (await server.projects.read("ana", id))?.progress;

describe("the slots", () => {
  it("say in words what identity they ask for, their state and the deck they hold", async () => {
    await open(await server.seed("identities32"));

    expect(
      screen.getByRole("heading", { name: "One of each", level: 1 })
    ).toBeVisible();
    expect(
      screen.getByText("1 of 32 built, 0 planned, 31 empty")
    ).toBeVisible();
    expect(slot("White, Blue").getByText("Built")).toBeVisible();
    expect(
      slot("White, Blue").getByRole("link", { name: "Skies" })
    ).toHaveAttribute("href", "/builder/skies");
    expect(
      slot("White, Blue").getAllByText("Brago, King Eternal")
    ).toHaveLength(2);
    expect(slot("Colourless").getByText("Empty")).toBeVisible();
    expect(
      slot("White, Blue, Black, Red, Green").getByText("Empty")
    ).toBeVisible();
  });

  it("speak French", async () => {
    await open(await server.seed(), "fr");

    expect(slot("Blanc, Bleu").getByText("Construit")).toBeVisible();
    expect(
      slot("Bleu, Noir").getByRole("button", {
        name: /^Écarter cet emplacement\s: Bleu, Noir$/,
      })
    ).toBeVisible();
  });

  it("say why a chosen deck no longer fits, and still show it", async () => {
    const id = await server.seed();
    await server.projects.decide(
      "ana",
      { projectId: id, key: "WU" },
      {
        kind: "pin",
        deckId: "blink",
      }
    );
    server.give([{ ...BLINK, colorIdentity: ["B", "G"] }]);
    await open(id);

    expect(
      slot("White, Blue").getByRole("link", { name: "Blink" })
    ).toBeVisible();
    expect(
      slot("White, Blue").getByText(
        /^No longer fits: its colour identity is now Black, Green\./
      )
    ).toBeVisible();
  });

  it("say when a chosen deck is not a Commander deck any more", async () => {
    const id = await server.seed();
    await server.projects.decide(
      "ana",
      { projectId: id, key: "WU" },
      {
        kind: "pin",
        deckId: "blink",
      }
    );
    server.give([{ ...BLINK, isCommanderDeck: false }]);
    await open(id);

    expect(
      slot("White, Blue").getByText(
        /^No longer fits: it is not a Commander deck/
      )
    ).toBeVisible();
  });
});

describe("a decision", () => {
  it("puts another matching deck in the slot, then goes back to the default", async () => {
    const user = await open(await server.seed());
    const azorius = slot("White, Blue");
    expect(azorius.queryByText("You chose this deck.")).not.toBeInTheDocument();

    await press(user, "Use this deck: Blink");
    await azorius.findByText("You chose this deck.");
    expect(
      azorius.getAllByRole("link").map((link) => link.textContent)
    ).toEqual(["Blink", "Skies"]);
    expect(screen.getByRole("status")).toHaveTextContent(
      "Blink is now the deck of this slot: White, Blue."
    );
    // The button pressed has left with its line.
    expect(screen.getByRole("heading", { name: "White, Blue" })).toHaveFocus();

    await press(user, "Back to the default deck: White, Blue");
    await waitFor(() =>
      expect(
        azorius.queryByText("You chose this deck.")
      ).not.toBeInTheDocument()
    );
    expect(azorius.getAllByRole("link")[0]).toHaveTextContent("Skies");
  });

  it("skips a slot, which leaves the count, and takes it back", async () => {
    const user = await open(await server.seed());

    await press(user, "Skip this slot: Blue, Black");
    expect(
      await screen.findByText("1 of 9 built, 0 planned, 8 empty, 1 skipped")
    ).toBeVisible();
    expect(slot("Blue, Black").getByText("Skipped")).toBeVisible();

    await press(user, "Take this slot back: Blue, Black");
    expect(
      await screen.findByText("1 of 10 built, 0 planned, 9 empty")
    ).toBeVisible();
  });

  it("that is refused leaves the slot as it was, and a toast says why", async () => {
    const user = await open(await server.seed());
    msw.use(
      http.patch("*/api/projects/:id/slots/:key", () =>
        HttpResponse.json({}, { status: 500 })
      )
    );

    await press(user, "Skip this slot: Blue, Black");

    await waitFor(() =>
      expect(toasts()).toEqual([
        "Blue, Black — This was not saved. Check your connection, then try again.",
      ])
    );
    expect(slot("Blue, Black").getByText("Empty")).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Skip this slot: Blue, Black" })
    ).toHaveFocus();
  });
});

describe("a plan", () => {
  const find = async (user: UserEvent, name: string) => {
    const dialog = await screen.findByRole("dialog");
    await user.type(
      within(dialog).getByRole("textbox", { name: "Search for a card…" }),
      name
    );
    await user.click(
      await within(dialog).findByRole("button", { name: new RegExp(name) })
    );
    return within(dialog);
  };

  it("names a commander found by search with a note, and can be changed and removed", async () => {
    const id = await server.seed("identities32");
    const user = await open(id);

    await press(user, "Plan a commander: Blue");
    const dialog = await find(user, "Talrand");
    expect(dialog.getByText("Commander: Talrand, Sky Summoner")).toBeVisible();
    await user.type(
      dialog.getByRole("textbox", { name: "Note (optional)" }),
      "counterspells"
    );
    await user.click(dialog.getByRole("button", { name: "Save the plan" }));

    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
    );
    expect(slot("Blue").getByText("Planned")).toBeVisible();
    expect(slot("Blue").getByText("Talrand, Sky Summoner")).toBeVisible();
    expect(slot("Blue").getByText("counterspells")).toBeVisible();
    const change = screen.getByRole("button", {
      name: "Change the plan: Blue",
    });
    await waitFor(() => expect(change).toHaveFocus());

    await user.click(change);
    const again = within(screen.getByRole("dialog"));
    const note = again.getByRole("textbox", { name: "Note (optional)" });
    expect(note).toHaveValue("counterspells");
    await user.clear(note);
    await user.click(again.getByRole("button", { name: "Save the plan" }));
    await waitFor(() =>
      expect(slot("Blue").queryByText("counterspells")).not.toBeInTheDocument()
    );
    expect(slot("Blue").getByText(TALRAND.name)).toBeVisible();

    await press(user, "Remove the plan: Blue");
    expect(await slot("Blue").findByText("Empty")).toBeVisible();
    expect(screen.getByRole("heading", { name: "Blue" })).toHaveFocus();
  });

  it("says that a commander of another identity does not fit, and keeps the note", async () => {
    const id = await server.seed("identities32");
    const user = await open(id);

    await press(user, "Plan a commander: Blue");
    const dialog = await find(user, "Krenko");
    const note = dialog.getByRole("textbox", { name: "Note (optional)" });
    await user.type(note, "goblins");
    await user.click(dialog.getByRole("button", { name: "Save the plan" }));

    expect(await dialog.findByRole("alert")).toHaveTextContent(
      "This commander does not fit the slot: its colour identity is Red, and the slot asks for Blue."
    );
    expect(note).toHaveValue("goblins");
    expect(await decisions(id)).toMatchObject({ planned: 0 });
  });
});

describe("the project itself", () => {
  it("takes another name", async () => {
    const id = await server.seed();
    const user = await open(id);

    await press(user, "Rename");
    const field = screen.getByRole("textbox", { name: "Project name" });
    expect(field).toHaveValue("One of each");
    await user.clear(field);
    await user.type(field, "Guilds{Enter}");

    expect(
      await screen.findByRole("heading", { name: "Guilds", level: 1 })
    ).toBeVisible();
    expect((await server.projects.read("ana", id))?.name).toBe("Guilds");
  });

  it("is deleted once the player confirms, who reads that no deck changes", async () => {
    const id = await server.seed();
    const user = await open(id);

    await press(user, "Delete the project");
    const dialog = within(screen.getByRole("dialog"));
    expect(
      dialog.getByText(/none is changed, moved or deleted\.$/)
    ).toBeVisible();
    await user.click(dialog.getByRole("button", { name: "Cancel" }));
    expect(await server.projects.read("ana", id)).not.toBeNull();

    await press(user, "Delete the project");
    await user.click(
      within(screen.getByRole("dialog")).getByRole("button", {
        name: "Delete",
      })
    );
    await waitFor(() => expect(push.mock.calls[0]?.[0]).toBe("/projects"));
    expect(await server.projects.read("ana", id)).toBeNull();
  });

  it("that is not the player's, or is gone, is said not to exist", async () => {
    renderWithProviders(
      <AppRouter push={push}>
        <ProjectPageClient id="never-was" />
      </AppRouter>
    );

    expect(
      await screen.findByText(
        "This project does not exist, or it belongs to another player."
      )
    ).toBeVisible();
    expect(screen.getByRole("link", { name: "All projects" })).toHaveAttribute(
      "href",
      "/projects"
    );
  });

  it("shows only its count once every slot is built", async () => {
    const id = await server.seed("shards5");
    server.give(
      ["WUG", "WUB", "UBR", "BRG", "WRG"].map((key) => ({
        ...SKIES,
        deckId: key,
        name: key,
        colorIdentity: (["W", "U", "B", "R", "G"] as const).filter((color) =>
          key.includes(color)
        ),
      }))
    );
    await open(id);

    expect(screen.getByText("5 of 5 built, 0 planned, 0 empty")).toBeVisible();
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
  });
});

it("breaks long names instead of cutting them", async () => {
  const name = "Kommandeursturnierdeckzusammenstellungen".repeat(2);
  server.give([{ ...SKIES, name }]);
  await open(await server.seed("pairs10", name));

  for (const shown of [
    screen.getByRole("heading", { name, level: 1 }),
    screen.getByRole("link", { name }),
  ]) {
    expect(shown.closest("[class*='overflow-wrap:anywhere']")).not.toBeNull();
    expect(shown).not.toHaveClass("truncate");
  }
});
