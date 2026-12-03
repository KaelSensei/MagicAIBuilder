/**
 * The Rule 0 section's requests to `/api/decks/<id>/rule-zero`, each turned
 * into the phase the section shows next (I-15).
 *
 * Deck building, ui. Kept out of `RuleZeroSheetSection.tsx` so the component
 * holds the disclosure and what it shows, and this module holds the load and
 * the save, and which phase each answer leads to.
 *
 * @module deck/rule-zero-sheet-requests
 */
import { parseSheetResponse } from "@/lib/rule-zero/sheet-response";
import {
  type RuleZeroSheetDraft,
  type SheetSpeed,
} from "@/lib/rule-zero/sheet";

/** A blank sheet a player can fill before the first save. */
const EMPTY_DRAFT: RuleZeroSheetDraft = {
  speed: "core" satisfies SheetSpeed,
  winConditions: [],
  combos: { present: false, note: "" },
  extraTurns: { present: false, note: "" },
  resourceDenial: { present: false, note: "" },
  proxyCount: 0,
  houseRules: "",
};

/**
 * What the Rule 0 section shows: nothing while closed, a loading line, a
 * sign-in line, a failed load, or the editor with the sheet and the outcome
 * of the last save (`problem`, `saved`).
 */
export type SheetPhase =
  | { readonly kind: "closed" }
  | { readonly kind: "loading" }
  | { readonly kind: "sign-in" }
  | { readonly kind: "load-failed" }
  | {
      readonly kind: "ready";
      readonly id: string | null;
      readonly draft: RuleZeroSheetDraft;
      readonly saving: boolean;
      readonly problem: "invalid" | "unavailable" | null;
      readonly saved: boolean;
    };

/**
 * Loads the deck owner's sheet.
 *
 * @param deckId - the deck whose sheet is read
 * @returns the phase after GET: sign-in for 401 or 403, load-failed for any
 *   other error status, a network error or a body that is not a sheet.
 *   Never throws.
 */
export async function loadSheet(deckId: string): Promise<SheetPhase> {
  try {
    const response = await fetch(
      `/api/decks/${encodeURIComponent(deckId)}/rule-zero`
    );
    if (response.status === 401 || response.status === 403)
      return { kind: "sign-in" };
    if (!response.ok) return { kind: "load-failed" };
    return readyFrom(await response.json());
  } catch {
    return { kind: "load-failed" };
  }
}

/**
 * Stores a draft: POST for a deck with no sheet yet, PATCH otherwise.
 *
 * @param deckId - the deck whose sheet is written
 * @param id - the stored sheet's id, or null before the first save
 * @param draft - the declared fields to store
 * @returns the phase after POST or PATCH. Never throws.
 */
export async function saveSheet(
  deckId: string,
  id: string | null,
  draft: RuleZeroSheetDraft
): Promise<SheetPhase> {
  try {
    const response = await fetch(
      `/api/decks/${encodeURIComponent(deckId)}/rule-zero`,
      {
        method: id === null ? "POST" : "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(draft),
      }
    );
    if (response.status === 400) {
      return {
        kind: "ready",
        id,
        draft,
        saving: false,
        problem: "invalid",
        saved: false,
      };
    }
    if (!response.ok) {
      return {
        kind: "ready",
        id,
        draft,
        saving: false,
        problem: "unavailable",
        saved: false,
      };
    }
    const stored = parseSheetResponse(await response.json());
    if (stored.kind !== "sheet") {
      return {
        kind: "ready",
        id,
        draft,
        saving: false,
        problem: "unavailable",
        saved: false,
      };
    }
    return {
      kind: "ready",
      id: stored.id,
      draft: stored.draft,
      saving: false,
      problem: null,
      saved: true,
    };
  } catch {
    return {
      kind: "ready",
      id,
      draft,
      saving: false,
      problem: "unavailable",
      saved: false,
    };
  }
}

/** @returns a ready phase, or load-failed when the body is not a sheet. */
function readyFrom(body: unknown): SheetPhase {
  const parsed = parseSheetResponse(body);
  if (parsed.kind === "empty") {
    return {
      kind: "ready",
      id: null,
      draft: EMPTY_DRAFT,
      saving: false,
      problem: null,
      saved: false,
    };
  }
  if (parsed.kind === "sheet") {
    return {
      kind: "ready",
      id: parsed.id,
      draft: parsed.draft,
      saving: false,
      problem: null,
      saved: false,
    };
  }
  return { kind: "load-failed" };
}
