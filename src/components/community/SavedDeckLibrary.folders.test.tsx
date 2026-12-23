/**
 * Renaming and deleting a folder of saved public decks: the app's own dialog
 * asks, sends the change and says there what went wrong. MSW serves the
 * library's routes; a test replaces the one it fails.
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import { setupMsw } from "@/test/msw";
import { renderWithIntl, type TestLocale } from "@/test/render-with-intl";
import { SavedDeckLibrary } from "./SavedDeckLibrary";

const FOLDER_ROUTE = "/api/community/deck-folders/:folderId";

const SAVED_DECK = {
  createdAt: "2026-09-24T10:00:00.000Z",
  deck: {
    id: "deck-1",
    name: "Bant Value",
    format: "commander",
    commanderName: "Atraxa",
    user: { username: "kael", name: null },
  },
};

const IDEAS = { id: "folder-1", name: "Ideas", savedDecks: [SAVED_DECK] };

/** The folders the server holds; without one, the deck is unfiled. */
let folders: readonly (typeof IDEAS)[] = [];
/** The changes the server received. */
let sent: string[] = [];

const server = setupMsw(
  http.get("/api/community/deck-folders", () =>
    HttpResponse.json({
      folders,
      unfiled: folders.length === 0 ? [SAVED_DECK] : [],
    })
  ),
  http.patch(FOLDER_ROUTE, async ({ request }) => {
    sent.push(`PATCH ${await request.text()}`);
    folders = [{ ...IDEAS, name: "Brews" }];
    return HttpResponse.json({ id: IDEAS.id, name: "Brews" });
  }),
  http.delete(FOLDER_ROUTE, () => {
    sent.push("DELETE");
    folders = [];
    return HttpResponse.json({ deleted: true });
  })
);

beforeEach(() => {
  folders = [IDEAS];
  sent = [];
});

/** Presses a button of the folder "Ideas" and returns the dialog it opens. */
async function ask(button: string, title: string, locale: TestLocale = "en") {
  const user = userEvent.setup();
  renderWithIntl(<SavedDeckLibrary />, { locale });
  await user.click(await screen.findByRole("button", { name: button }));
  return { user, dialog: screen.getByRole("dialog", { name: title }) };
}

describe("renaming a folder of saved decks", () => {
  it("shows the new name and gives focus back to its button", async () => {
    const { user, dialog } = await ask("Rename Ideas", "Rename Ideas");
    const field = within(dialog).getByRole("textbox", { name: "Folder name" });
    expect(field).toHaveValue("Ideas");

    await user.clear(field);
    await user.type(field, "Brews");
    await user.click(within(dialog).getByRole("button", { name: "Save" }));

    expect(
      await screen.findByRole("heading", { name: "Brews" })
    ).toBeInTheDocument();
    expect(sent).toEqual(['PATCH {"name":"Brews"}']);
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Rename Brews" })).toHaveFocus()
    );
  });

  it("keeps the name typed when the network loses it", async () => {
    server.use(http.patch(FOLDER_ROUTE, () => HttpResponse.error()));
    const { user, dialog } = await ask("Rename Ideas", "Rename Ideas");
    const field = within(dialog).getByRole("textbox", { name: "Folder name" });

    await user.clear(field);
    await user.type(field, "Brews{Enter}");

    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      "The folder was not renamed. Try again."
    );
    expect(field).toHaveValue("Brews");
  });
});

describe("deleting a folder of saved decks", () => {
  it("names it in French, says its decks are kept, and moves focus to the library", async () => {
    const { user, dialog } = await ask(
      "Supprimer Ideas",
      "Supprimer Ideas ?",
      "fr"
    );
    expect(dialog).toHaveTextContent(
      "Ses decks ne sont pas supprimés : ils passent dans « Sans dossier »."
    );

    await user.click(within(dialog).getByRole("button", { name: "Supprimer" }));

    expect(
      await screen.findByRole("heading", { name: "Sans dossier" })
    ).toBeInTheDocument();
    expect(sent).toEqual(["DELETE"]);
    await waitFor(() =>
      expect(
        screen.getByRole("region", { name: "Decks publics enregistrés" })
      ).toHaveFocus()
    );
  });

  it("counts a folder already deleted in another tab as deleted", async () => {
    server.use(
      http.delete(FOLDER_ROUTE, () => {
        folders = [];
        return HttpResponse.json(
          { error: "Folder not found" },
          { status: 404 }
        );
      })
    );
    const { user, dialog } = await ask("Delete Ideas", "Delete Ideas?");

    await user.click(within(dialog).getByRole("button", { name: "Delete" }));

    expect(
      await screen.findByRole("heading", { name: "Unfiled" })
    ).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it.each([
    [401, "Your session has ended. Sign in again to organize your decks."],
    [500, "The folder was not deleted. Try again."],
  ])("refused with %i says why, and keeps the folder", async (status, text) => {
    server.use(
      http.delete(FOLDER_ROUTE, () =>
        HttpResponse.json({ error: "Refused" }, { status })
      )
    );
    const { user, dialog } = await ask("Delete Ideas", "Delete Ideas?");

    await user.click(within(dialog).getByRole("button", { name: "Delete" }));

    expect(await within(dialog).findByRole("alert")).toHaveTextContent(text);
    await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(screen.getByRole("heading", { name: "Ideas" })).toBeInTheDocument();
  });
});
