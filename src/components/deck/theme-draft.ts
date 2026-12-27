/**
 * The theme the player is editing in the builder's Theme panel, before it is
 * a `DeckTheme` the coverage can read.
 *
 * Deck analysis (ui), I-102 slices 2 and 3
 * (`docs/product/specs/i102-a-theme-you-can-measure.md`). A handle the player
 * has not filled yet is kept in the draft and left out of the theme, so a
 * half-typed handle never counts as matching nothing.
 * Not responsible for: the save (`use-theme-editor.ts`), matching
 * (`lib/deck/theme-match.ts`) or counting (`lib/deck/theme-coverage.ts`).
 *
 * @module components/deck/theme-draft
 */
import { handleTuple, MAX_HANDLES, readHandle } from "@/lib/deck/stored-theme";
import type { DeckTheme, ThemeHandle } from "@/lib/deck/theme-match";

/** A handle kind version 1 reads from a stored card field. */
export type StoredHandleKind = ThemeHandle["kind"];

/** The handle kinds the player can choose, in the order the spec lists them (I-102 2.1). */
export const STORED_HANDLE_KINDS: readonly StoredHandleKind[] = [
  "creatureType",
  "nameWord",
  "firstLetter",
  "textWord",
  "cardType",
];

/**
 * The handle kinds that need card details the deck does not store yet. They
 * are shown greyed, never as a zero count (I-102 6.2), until I-67's printings
 * land (slice 6).
 */
export const PENDING_HANDLE_KINDS = [
  "artist",
  "planeOrSet",
  "watermark",
  "flavorWord",
] as const;

/** One handle as the player edits it; `id` keys its row. */
export interface HandleDraft {
  readonly id: number;
  readonly kind: StoredHandleKind;
  readonly value: string;
  /** Read only by a first-letter handle */
  readonly ignoreLeadingThe: boolean;
}

/** What the player can change on one handle. */
export type HandleChanges = Partial<
  Pick<HandleDraft, "kind" | "value" | "ignoreLeadingThe">
>;

/** The whole theme as the player edits it. */
export interface ThemeDraft {
  readonly handles: readonly HandleDraft[];
  readonly match: DeckTheme["match"];
  /** Basic lands are left out until the player counts them (I-102 2.3) */
  readonly countBasics: boolean;
  /** The id the next added handle takes */
  readonly nextId: number;
}

/** A change the player makes to the draft. */
export type ThemeDraftAction =
  | { readonly type: "addHandle" }
  | { readonly type: "removeHandle"; readonly id: number }
  | {
      readonly type: "editHandle";
      readonly id: number;
      readonly changes: HandleChanges;
    }
  | { readonly type: "setMatch"; readonly match: DeckTheme["match"] }
  | { readonly type: "setCountBasics"; readonly countBasics: boolean };

/**
 * A blank handle: a creature type, the first kind listed.
 *
 * @param id - the row's key
 */
function blankHandle(id: number): HandleDraft {
  return { id, kind: "creatureType", value: "", ignoreLeadingThe: false };
}

/** The draft of a deck without a theme: one blank handle, "any", basics left out. */
const INITIAL_THEME_DRAFT: ThemeDraft = {
  handles: [blankHandle(0)],
  match: "any",
  countBasics: false,
  nextId: 1,
};

/**
 * Applies one change of the player to the draft. Adding a fourth handle does
 * nothing: a theme holds at most three (I-102 2.1).
 *
 * @param draft - the draft before the change
 * @param action - the change
 * @returns the draft after the change
 */
export function themeDraftReducer(
  draft: ThemeDraft,
  action: ThemeDraftAction
): ThemeDraft {
  switch (action.type) {
    case "addHandle":
      return draft.handles.length >= MAX_HANDLES
        ? draft
        : {
            ...draft,
            handles: [...draft.handles, blankHandle(draft.nextId)],
            nextId: draft.nextId + 1,
          };
    case "removeHandle":
      return {
        ...draft,
        handles: draft.handles.filter((handle) => handle.id !== action.id),
      };
    case "editHandle":
      return {
        ...draft,
        handles: draft.handles.map((handle) =>
          handle.id === action.id ? { ...handle, ...action.changes } : handle
        ),
      };
    case "setMatch":
      return { ...draft, match: action.match };
    case "setCountBasics":
      return { ...draft, countBasics: action.countBasics };
  }
  const _exhaustive: never = action;
  return _exhaustive;
}

/**
 * The theme the coverage reads, from the filled handles only.
 *
 * @param draft - the theme as the player edits it
 * @returns the theme, or `null` while no handle is filled
 */
export function themeFromDraft(draft: ThemeDraft): DeckTheme | null {
  const handles = handleTuple(
    draft.handles.flatMap((row) => {
      const handle = readHandle(row);
      return handle ? [handle] : [];
    })
  );
  return handles
    ? { handles, match: draft.match, countBasics: draft.countBasics }
    : null;
}

/**
 * The editor's rows for a stored theme.
 *
 * @param theme - the stored theme, or `null` for a deck without one
 * @returns one row per handle, or one blank row
 */
export function draftFromTheme(theme: DeckTheme | null): ThemeDraft {
  if (!theme) return INITIAL_THEME_DRAFT;
  return {
    handles: theme.handles.map((handle, id) => ({
      ...blankHandle(id),
      ...handle,
    })),
    match: theme.match,
    countBasics: theme.countBasics ?? false,
    nextId: theme.handles.length,
  };
}

/** What a draft says, without its row ids: a blank row counts, spaces around a value do not. */
function draftKey({ handles, match, countBasics }: ThemeDraft): string {
  const rows = handles.map(({ kind, value, ignoreLeadingThe }) => [
    kind,
    value.trim(),
    kind === "firstLetter" && ignoreLeadingThe,
  ]);
  return JSON.stringify([rows, match, countBasics]);
}

/** Whether two drafts would be saved as the same theme. */
export function holdsSameTheme(one: ThemeDraft, other: ThemeDraft): boolean {
  return draftKey(one) === draftKey(other);
}

/** Whether no row has a value yet. */
export function isBlankDraft({ handles }: ThemeDraft): boolean {
  return handles.every(({ value }) => value.trim() === "");
}
