/**
 * Where the platform route (I-50 slice 1) reads set codes from: the adapter
 * between Scryfall's set objects and the Arena and MTGO codes
 * `card-platform.ts` uses.
 *
 * @module scryfall/platform-set-reader
 */
import "server-only";
import { httpGet } from "@/lib/http";
import { isRecord } from "@/lib/guards";
import { rememberSetCodes, type PlatformSetSource } from "./card-platform";
import { SCRYFALL_API } from "./constants";

/** One set's platform codes, reused for 24 hours once found. */
export const lookUpPlatformSet = rememberSetCodes(loadSet, () => Date.now());

async function loadSet(code: string): Promise<PlatformSetSource | null> {
  try {
    const response = await httpGet(
      `${SCRYFALL_API}/sets/${encodeURIComponent(code)}`
    );
    const body: unknown = await response.json();
    return readSet(body);
  } catch {
    return null;
  }
}

function readSet(value: unknown): PlatformSetSource | null {
  if (
    !isRecord(value) ||
    typeof value.code !== "string" ||
    value.code.length === 0
  )
    return null;
  return {
    code: value.code,
    arena_code: typeof value.arena_code === "string" ? value.arena_code : null,
    mtgo_code: typeof value.mtgo_code === "string" ? value.mtgo_code : null,
  };
}
