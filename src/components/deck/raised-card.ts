/**
 * Which card of a stack stands over the others (I-37 requirement 2.4).
 *
 * Deck building (ui state), pure: the Stacks view sends what the player does to
 * {@link raiseCard} and draws {@link raisedCardId} over the rest. One card at a
 * time, or the higher one would hide the image of the one below it.
 *
 * @module deck/raised-card
 */

/** What the player points at in one stack. Cards are named by their id. */
export interface RaisedCard {
  /** The card the pointer or the focus reached last. */
  readonly reached: string | null;
  /** The card that holds the focus, raised again once the pointer has left. */
  readonly focused: string | null;
  /** The card whose actions are open: it stays up until they close. */
  readonly open: string | null;
}

/** A stack nobody points at. */
export const NO_RAISED_CARD: RaisedCard = {
  reached: null,
  focused: null,
  open: null,
};

/** What a player does on a stack. */
export type RaiseEvent =
  | { readonly type: "pointerOver"; readonly id: string }
  | { readonly type: "pointerOut"; readonly id: string }
  | { readonly type: "focus"; readonly id: string }
  | { readonly type: "blur"; readonly id: string }
  | { readonly type: "toggleActions"; readonly id: string }
  | { readonly type: "closeActions" }
  /** The card left the stack; an undo can bring it back under the same id. */
  | { readonly type: "gone"; readonly id: string };

/** `id`, unless it is the card that was left. */
function unless(left: string, id: string | null): string | null {
  return id === left ? null : id;
}

/**
 * The stack after `event`.
 *
 * @param state - what the player pointed at until now
 * @param event - what the player just did
 */
export function raiseCard(state: RaisedCard, event: RaiseEvent): RaisedCard {
  switch (event.type) {
    case "pointerOver":
      return { ...state, reached: event.id };
    case "pointerOut":
      // Another card may have been reached before this one hears it was left.
      return state.reached === event.id
        ? { ...state, reached: state.focused }
        : state;
    case "focus":
      return {
        reached: event.id,
        focused: event.id,
        open: state.open === event.id ? event.id : null,
      };
    case "blur":
      return {
        ...state,
        reached: unless(event.id, state.reached),
        focused: unless(event.id, state.focused),
      };
    case "toggleActions":
      return { ...state, open: state.open === event.id ? null : event.id };
    case "closeActions":
      return { ...state, open: null };
    case "gone":
      return {
        reached: unless(event.id, state.reached),
        focused: unless(event.id, state.focused),
        open: unless(event.id, state.open),
      };
    default: {
      const unhandled: never = event;
      return unhandled;
    }
  }
}

/** The card to draw over the others, or null while the stack is at rest. */
export function raisedCardId(state: RaisedCard): string | null {
  return state.open ?? state.reached;
}
