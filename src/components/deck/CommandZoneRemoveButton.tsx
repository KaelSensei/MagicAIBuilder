"use client";
/**
 * The red "×" in the corner of a command-zone tile of the editor grid, which
 * takes the commander, the partner or the companion out of the deck.
 *
 * The three tiles carried a copy each, and the copies drifted: only the
 * commander's showed on keyboard focus, and all three read as "×" to a screen
 * reader (I-04 accessibility bundle 5).
 *
 * @module deck/CommandZoneRemoveButton
 */

interface CommandZoneRemoveButtonProps {
  /** What the button removes ("Remove partner"): its accessible name and its tooltip */
  readonly label: string;
  /** Takes the tile's card out of the command zone */
  readonly onRemove: () => void;
}

/**
 * Removes one command-zone card from its grid tile.
 *
 * Hidden until a pointer hovers the tile (`group/card`), it still shows when a
 * keyboard focuses it and on screens without hover (WCAG 2.2 SC 2.4.7). Its
 * target is 24 px, and 32 px on a touch screen, as the 99's remove button
 * (SC 2.5.8). The label is the name, since the "×" content would be the name
 * otherwise and a title is only a description.
 *
 * @param props - The button's label and its remove action
 * @returns The remove button, positioned in the tile's top-left corner
 */
export function CommandZoneRemoveButton({ label, onRemove }: CommandZoneRemoveButtonProps) {
  return (
    <button
      type="button"
      onClick={(event) => {
        event.stopPropagation();
        onRemove();
      }}
      className="absolute top-1 left-1 opacity-0 group-hover/card:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100 transition-opacity bg-red-600/80 hover:bg-red-600 text-white rounded-full h-6 w-6 [@media(hover:none)]:h-8 [@media(hover:none)]:w-8 flex items-center justify-center text-xs shadow-lg z-10"
      aria-label={label}
      title={label}
    >
      ×
    </button>
  );
}
