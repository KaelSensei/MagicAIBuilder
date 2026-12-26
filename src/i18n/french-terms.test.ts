/**
 * The words the French site no longer uses (first visit of 2026-12-26).
 *
 * A first-time player met English words left as they are, two names for one
 * tool, and words that mean something else in French. Each line below names the
 * word that left and the one that says it now, so that a new string does not
 * bring it back.
 */
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const FRENCH_DIR = join(__dirname, "..", "messages", "fr");

/** The word that left, and what the site says now. */
const REPLACED: readonly (readonly [old: RegExp, now: string])[] = [
  [/cartes? à impact/iu, "Game Changers"],
  [/listes? de ban\b/iu, "cartes bannies"],
  [/édition (?:groupée|en bloc)/iu, "Modifier en texte"],
  [/créer une branche/iu, "Copier ce deck"],
  [/croiseur de bataille/iu, "Battlecruiser"],
  [/commandant ci-dessus/iu, "Aucun commandant"],
  [/\bscoring\b/iu, "estimation du bracket"],
  [/plancher de bracket/iu, "bracket minimum"],
  [/forçage|^forcer$/iu, "Choisir moi-même"],
  [/\brampe\b/iu, "accélération de mana"],
  [/\brulings?\b/iu, "précisions de règles"],
  [/\bsnapshots?\b/iu, "version"],
  [/\bgameplan\b/iu, "plan de jeu"],
  [/\bbrief\b/iu, "consignes"],
  [/\bgoldfisher\b/iu, "jouer en solo"],
  [/borne (?:inférieure|supérieure)/iu, "au moins"],
  [/\{count\} identité couleur/iu, "cartes hors de l’identité de couleur"],
];

/** Every text of a catalog, with its key path. */
function texts(value: unknown, path: string): readonly [string, string][] {
  if (typeof value === "string") return [[path, value]];
  if (typeof value !== "object" || value === null) return [];
  return Object.entries(value).flatMap(([key, child]) =>
    texts(child, `${path}.${key}`)
  );
}

const FRENCH_TEXTS = readdirSync(FRENCH_DIR).flatMap((file) =>
  texts(JSON.parse(readFileSync(join(FRENCH_DIR, file), "utf8")), file)
);

describe("the French catalog", () => {
  it.each(REPLACED)("no longer says %s, but « %s »", (old) => {
    expect(FRENCH_TEXTS.filter(([, text]) => old.test(text))).toEqual([]);
  });
});
