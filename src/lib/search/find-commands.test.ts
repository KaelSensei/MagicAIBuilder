import { describe, expect, it } from "vitest";
import { findCommands } from "./find-commands";

const UNDO = {
  id: "undo",
  name: "Annuler la dernière modification du deck",
  words: "défaire revenir",
};
const SAVE = {
  id: "save",
  name: "Enregistrer le deck maintenant",
  words: "sauvegarder",
};
const EXPORT = {
  id: "export",
  name: "Exporter le deck",
  words: "télécharger copier",
};
const IMPORT = { id: "import", name: "Importer un deck", words: "coller" };
const COMMANDS = [UNDO, SAVE, EXPORT, IMPORT];

/** The ids of the commands a line finds. */
const found = (line: string, limit = 10) =>
  findCommands(COMMANDS, line, limit).map((command) => command.id);

describe("findCommands", () => {
  it("lists every command for an empty line, whatever the limit", () => {
    expect(found("", 1)).toEqual(["undo", "save", "export", "import"]);
    expect(found("   ", 1)).toHaveLength(4);
  });

  it.each([
    ["the start of a word", "expo", ["export"]],
    ["a word without its accent", "derniere", ["undo"]],
    ["words in another order", "deck exporter", ["export"]],
    ["another word for the same thing", "sauvegarder", ["save"]],
    ["one letter", "i", ["import"]],
  ])("finds a command by %s", (_what, line, ids) => {
    expect(found(line)).toEqual(ids);
  });

  it.each([
    ["the middle of a word", "port"],
    ["a card's name", "Sol Ring"],
    ["a line only partly about a command", "exporter bolt"],
  ])("finds none for %s", (_what, line) => {
    expect(found(line)).toEqual([]);
  });

  it("puts a match by name before a match by another word, and stops at the limit", () => {
    const paste = { id: "paste", name: "Copier la liste", words: "" };
    const commands = [EXPORT, paste];
    expect(findCommands(commands, "copier", 2)).toEqual([paste, EXPORT]);
    expect(findCommands(commands, "copier", 1)).toEqual([paste]);
  });

  it("finds a word inside a name written without spaces", () => {
    const save = { id: "save", name: "デッキを保存", words: "" };
    expect(findCommands([save], "保存", 3)).toEqual([save]);
  });
});
