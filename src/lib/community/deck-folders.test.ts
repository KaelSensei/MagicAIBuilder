import { describe, expect, it } from "vitest";
import { readSavedDeckFolders } from "./deck-folders";

describe("readSavedDeckFolders", () => {
  it("keeps valid folders and unfiled decks", () => {
    const savedDeck = {
      createdAt: "2026-09-24T10:00:00.000Z",
      deck: {
        id: "deck-1",
        name: "Bant Value",
        format: "commander",
        commanderName: "Atraxa",
        user: { username: "kael", name: null },
      },
    };

    expect(
      readSavedDeckFolders({
        folders: [{ id: "folder-1", name: "Ideas", savedDecks: [savedDeck] }],
        unfiled: [savedDeck],
      })
    ).toEqual({
      folders: [{ id: "folder-1", name: "Ideas", savedDecks: [savedDeck] }],
      unfiled: [savedDeck],
    });
  });

  // The library reads the format to say whether the deck can have a commander.
  it("discards a saved deck without its format", () => {
    const deck = { id: "deck-1", name: "Burn", user: null };

    expect(
      readSavedDeckFolders({
        folders: [],
        unfiled: [{ createdAt: "2026-09-24T10:00:00.000Z", deck }],
      })
    ).toEqual({ folders: [], unfiled: [] });
  });

  it("discards malformed API entries", () => {
    expect(
      readSavedDeckFolders({
        folders: [
          { id: "folder-1", name: "Ideas", savedDecks: [{ deck: null }] },
        ],
        unfiled: [{ createdAt: 42 }],
      })
    ).toEqual({ folders: [], unfiled: [] });
  });
});
