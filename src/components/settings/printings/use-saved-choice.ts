/**
 * A choice on screen and where its save stands, for the forms that save a printing rule: the
 * player's own in Settings, and one deck's in the builder (I-57 slices 4 and 10).
 *
 * @module components/settings/printings/use-saved-choice
 */
import { useRef, useState, type SyntheticEvent } from "react";
import type { SaveAnswer } from "./printing-rule-requests";

/** Where the save of the choice on screen stands. */
export type SaveState = "idle" | "saving" | SaveAnswer;

/** The choice, and the form's two handlers. */
export interface SavedChoice<Choice> {
  readonly choice: Choice;
  readonly state: SaveState;
  readonly change: (next: Choice) => void;
  /** The form's `onSubmit`. A press during a save does nothing. */
  readonly submit: (event: SyntheticEvent<HTMLFormElement>) => Promise<void>;
}

/**
 * @param initial - the choice as the server holds it
 * @param save - saves a choice; it must not reject
 */
export function useSavedChoice<Choice>(
  initial: Choice,
  save: (choice: Choice) => Promise<SaveAnswer>
): SavedChoice<Choice> {
  const [choice, setChoice] = useState(initial);
  const [state, setState] = useState<SaveState>("idle");
  const onScreen = useRef(initial);

  function change(next: Choice) {
    onScreen.current = next;
    setChoice(next);
    // The last answer spoke of the choice before this change.
    setState((current) => (current === "saving" ? current : "idle"));
  }

  async function submit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    if (state === "saving") return;
    setState("saving");
    const answer = await save(choice);
    // A choice made meanwhile is not saved: "Saved" would be untrue of it.
    const isStale = answer === "saved" && onScreen.current !== choice;
    setState(isStale ? "idle" : answer);
  }

  return { choice, state, change, submit };
}
