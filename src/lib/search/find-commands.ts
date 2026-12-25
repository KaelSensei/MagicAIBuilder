/**
 * Finds the commands of a page whose name answers a typed line.
 *
 * Card catalog, quick add (I-37 slice 22), pure. Case, accents and the order of
 * the words do not matter. A typed word must start a word of the command, so
 * that the letters of a card's name seldom bring a command up; it may sit
 * anywhere in Chinese or Japanese, which write no space between words.
 *
 * Not responsible for: what a command does, or whether it can act.
 *
 * @module search/find-commands
 */
import { foldForLookup } from "@/lib/text/fold-for-lookup";

/** What a command is found by, in the interface's language. */
export interface NamedCommand {
  readonly name: string;
  /** Other words a player may type for it, separated by spaces; may be empty. */
  readonly words: string;
}

const NOT_IN_A_WORD = /[^\p{L}\p{N}]+/u;
const WRITTEN_WITHOUT_SPACES =
  /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u;

/** The words of a folded or unfolded text, folded. */
function wordsOf(text: string): readonly string[] {
  return foldForLookup(text)
    .split(NOT_IN_A_WORD)
    .filter((word) => word !== "");
}

/** Whether every typed word starts, or in Chinese or Japanese is in, a word of `text`. */
function holdsAll(text: string, typed: readonly string[]): boolean {
  const words = wordsOf(text);
  return typed.every((part) =>
    words.some(
      (word) =>
        word.startsWith(part) ||
        (WRITTEN_WITHOUT_SPACES.test(part) && word.includes(part))
    )
  );
}

/**
 * The commands that answer a line: those whose name holds every typed word,
 * then those found by their other words, each in the order given.
 *
 * @param commands - the page's commands, in the order the player expects them
 * @param line - what the player typed; blank, it lists every command
 * @param limit - how many to return at most, once a word is typed
 * @returns the matching commands
 */
export function findCommands<TCommand extends NamedCommand>(
  commands: readonly TCommand[],
  line: string,
  limit: number
): readonly TCommand[] {
  const typed = wordsOf(line);
  if (typed.length === 0) return line.trim() === "" ? commands : [];
  const byName = commands.filter(({ name }) => holdsAll(name, typed));
  const byOtherWords = commands.filter(
    (command) =>
      !byName.includes(command) &&
      holdsAll(`${command.name} ${command.words}`, typed)
  );
  return [...byName, ...byOtherWords].slice(0, limit);
}
