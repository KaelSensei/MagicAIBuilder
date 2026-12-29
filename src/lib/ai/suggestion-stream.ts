/**
 * Client reader for the AI suggestion stream: guards each NDJSON event and
 * folds it into the suggestions, removals and analysis the panel shows.
 */
import type { StreamEvent } from "@/app/api/ai/suggest/route";
import { readNdjsonEvents } from "@/lib/async/ndjson-lines";
import { isRecordOrArray } from "@/lib/guards";
import { isSuggestionData } from "./suggestion-shape";
import { readModelCallIdentity } from "./reproduction-statement";
import type { ModelCallIdentity } from "./reproduction-statement";
import type {
  AISuggestionResult,
  CardRemoval,
  CardSuggestion,
} from "./suggestion-types";

/** Running suggestion state while an NDJSON stream is read. */
export interface SuggestionStreamAcc {
  suggestions: CardSuggestion[];
  removals: CardRemoval[];
  analysis: string;
  provider: AISuggestionResult["provider"];
  reproduction: ModelCallIdentity | null;
  /** How many entries the server could not read; absent when it says nothing of them. */
  unreadable?: number;
}

/**
 * Accepts one NDJSON object as a suggestion-stream event.
 *
 * @param value - parsed line
 * @returns whether the object matches a known event
 */
function isStreamEvent(value: unknown): value is StreamEvent {
  if (!isRecordOrArray(value) || typeof value.type !== "string") return false;
  switch (value.type) {
    case "analysis": {
      const provider = value.provider;
      return (
        typeof value.content === "string" &&
        (provider === "anthropic" || provider === "openai" || provider === "mock")
      );
    }
    case "suggestion":
      return isSuggestionData(value.data);
    case "removal":
      return isRemovalData(value.data);
    case "done":
      return true;
    case "error":
      return typeof value.message === "string";
    default:
      return false;
  }
}

/**
 * True when a removal payload names a card and a reason.
 *
 * @param value - event data
 * @returns whether the removal can be stored
 */
function isRemovalData(value: unknown): boolean {
  return (
    isRecordOrArray(value) &&
    typeof value.name === "string" &&
    typeof value.reason === "string"
  );
}

/** Whether a value off the wire, unchecked until here, is a count worth telling. */
function isCount(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value > 0;
}

/**
 * Applies one event to the accumulator.
 *
 * @param event - validated stream event
 * @param acc - accumulator updated in place
 * @returns whether the caller should publish the new state
 */
function applyStreamEvent(event: StreamEvent, acc: SuggestionStreamAcc): boolean {
  switch (event.type) {
    case "analysis":
      acc.analysis = event.content;
      acc.provider = event.provider;
      return true;
    case "suggestion":
      acc.suggestions.push(event.data);
      return true;
    case "removal":
      acc.removals.push(event.data);
      return true;
    case "done": {
      const identity = readModelCallIdentity(
        "reproduction" in event ? event.reproduction : undefined
      );
      acc.reproduction = identity;
      if (isCount(event.unreadable)) acc.unreadable = event.unreadable;
      return identity !== null || acc.unreadable !== undefined;
    }
    case "error":
      throw new Error(event.message);
    default: {
      const _exhaustive: never = event;
      return _exhaustive;
    }
  }
}

/**
 * Reads a NDJSON suggestion stream and publishes the accumulator after each change.
 *
 * The last event is read even when the stream ends without a line break after
 * it; an invalid tail is skipped like any other invalid line.
 *
 * @param reader - body reader from the suggest response
 * @param onUpdate - called with the accumulator after an event that changes it
 * @returns the final accumulator
 */
export async function processStream(
  reader: ReadableStreamDefaultReader<Uint8Array>,
  onUpdate: (acc: SuggestionStreamAcc) => void
): Promise<SuggestionStreamAcc> {
  const acc: SuggestionStreamAcc = {
    suggestions: [],
    removals: [],
    analysis: "",
    provider: "mock",
    reproduction: null,
  };

  for await (const event of readNdjsonEvents(reader, isStreamEvent)) {
    if (applyStreamEvent(event, acc)) onUpdate(acc);
  }
  return acc;
}
