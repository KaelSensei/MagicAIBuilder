/**
 * What `POST` and `GET /api/search/translate` answer, as the search panel reads
 * it (I-14): whether the search can be offered, the translated query, or why
 * there is none.
 *
 * The browser's half of natural-language search, read with plain guards so that
 * the builder's first load holds no schema library (I-71 slice 7). The server's
 * half, which writes these answers, is `natural-language-query`.
 *
 * @module search/natural-language-answer
 */
import { ALL_FORMATS, type DeckFormat } from "@/lib/deck/formats";
import { isNonEmptyString, isRecord } from "@/lib/guards";

const SEARCH_QUERY_ERROR_CODES = [
  "unavailable",
  "rate_limited",
  "allowance_exhausted",
  "ai_spend_ceiling_reached",
  "invalid_description",
  "invalid_query",
  "failed",
] as const;

/** Why a description did not become a query the player can run. */
export type SearchQueryErrorCode = (typeof SEARCH_QUERY_ERROR_CODES)[number];

/** The deck context echoed by POST /api/search/translate. */
export interface TranslatedQueryContext {
  readonly format: DeckFormat;
  readonly colorIdentity: readonly string[];
}

/** A translated query, or a stable error code for the search panel. */
export type SearchQueryReadResult =
  | {
      readonly ok: true;
      readonly query: string;
      readonly context: TranslatedQueryContext;
    }
  | { readonly ok: false; readonly code: SearchQueryErrorCode };

/**
 * Reads whether natural-language search can be offered.
 *
 * @param payload - JSON body from GET /api/search/translate
 * @returns true only when the server reports a configured provider
 */
export function readSearchAvailability(payload: unknown): boolean {
  return isRecord(payload) && payload.available === true;
}

/**
 * Reads a translation response without trusting its shape.
 *
 * @param payload - JSON body from POST /api/search/translate
 * @returns the query and deck context, or a known error code
 */
export function readSearchQueryResult(payload: unknown): SearchQueryReadResult {
  const translated = readTranslatedQuery(payload);
  if (translated) return { ok: true, ...translated };
  if (isRecord(payload) && isSearchQueryErrorCode(payload.code)) {
    return { ok: false, code: payload.code };
  }
  return { ok: false, code: "failed" };
}

function readTranslatedQuery(
  payload: unknown
): { query: string; context: TranslatedQueryContext } | null {
  if (!isRecord(payload) || !isNonEmptyString(payload.query)) return null;
  if (!isRecord(payload.context) || !isDeckFormat(payload.context.format))
    return null;
  if (!Array.isArray(payload.context.colorIdentity)) return null;
  const colorIdentity = payload.context.colorIdentity.filter(
    (color): color is string => typeof color === "string"
  );
  if (colorIdentity.length !== payload.context.colorIdentity.length)
    return null;
  return {
    query: payload.query,
    context: { format: payload.context.format, colorIdentity },
  };
}

const ERROR_CODE_NAMES: readonly string[] = SEARCH_QUERY_ERROR_CODES;
const FORMAT_NAMES: readonly string[] = ALL_FORMATS;

function isSearchQueryErrorCode(value: unknown): value is SearchQueryErrorCode {
  return typeof value === "string" && ERROR_CODE_NAMES.includes(value);
}

function isDeckFormat(value: unknown): value is DeckFormat {
  return typeof value === "string" && FORMAT_NAMES.includes(value);
}
