/**
 * What the browser asks of the player's wanted list (I-56 slice 1).
 *
 * Collection context, browser only. No write throws: one that is not saved says why, in a word the
 * page has a sentence for. The routes' own `error` texts are English and never shown.
 *
 * @module collection/wanted/wanted-list-requests
 */
import { withRequestDeadline } from "@/lib/async/request-deadline";
import { isRecord } from "@/lib/guards";
import type {
  AddOutcome,
  ChangeOutcome,
  WantedCardRequest,
  WantedItemChange,
  WantedRows,
} from "./wanted-list";

/** The reasons the routes give. */
const REASONS = [
  "gone",
  "unknown",
  "notFound",
  "sameWish",
  "otherCard",
  "busy",
  "notReady",
] as const;

/** Why the list was not read or changed. */
export type WantedRefusal =
  (typeof REASONS)[number] | "signedOut" | "tooMany" | "failed";

/** A write that was not saved. */
export interface WantedRefused {
  readonly kind: "refused";
  readonly why: WantedRefusal;
}

export type WantedAdded = Exclude<AddOutcome, { readonly kind: "refused" }>;
export type WantedChanged = Exclude<
  ChangeOutcome,
  { readonly kind: "refused" }
>;

/** The list could not be read. */
export class WantedListUnread extends Error {
  constructor(readonly why: WantedRefusal) {
    super(`The wanted list was not read: ${why}`);
    this.name = "WantedListUnread";
  }
}

const ITEMS = "/api/wishlist/items";
const itemUrl = (id: string) => `${ITEMS}/${encodeURIComponent(id)}`;

async function refusalOf(response: Response): Promise<WantedRefusal> {
  if (response.status === 401) return "signedOut";
  if (response.status === 429) return "tooMany";
  const body: unknown = await response.json().catch(() => null);
  const reason = isRecord(body) ? body.reason : undefined;
  return REASONS.find((known) => known === reason) ?? "failed";
}

// The routes and the page are deployed together: the shape is checked, not each field.
const isRows = (body: unknown): body is WantedRows =>
  isRecord(body) && Array.isArray(body.rows) && typeof body.total === "number";
const isAdded = (body: unknown): body is WantedAdded =>
  isRecord(body) &&
  ((body.kind === "added" && isRecord(body.row)) ||
    (body.kind === "listed" && isRecord(body.item)));
const isChanged = (body: unknown): body is WantedChanged =>
  isRecord(body) && body.kind === "changed" && isRecord(body.item);

/** Sends one write and reads its answer. No answer in time, or one of another shape, is `failed`. */
export async function send<Answer>(
  url: string,
  init: {
    readonly method: string;
    readonly body?: object;
    /** How long to wait, when the usual deadline is too short. */
    readonly deadlineMs?: number;
  },
  read: (response: Response) => Promise<Answer | null>
): Promise<Answer | WantedRefused> {
  try {
    return await withRequestDeadline(async (signal) => {
      const response = await fetch(url, {
        method: init.method,
        signal,
        ...(init.body && {
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(init.body),
        }),
      });
      if (!response.ok) {
        return { kind: "refused", why: await refusalOf(response) };
      }
      return (await read(response)) ?? { kind: "refused", why: "failed" };
    }, init.deadlineMs);
  } catch {
    return { kind: "refused", why: "failed" };
  }
}

/** Reads an answer's JSON, null for one of another shape. */
export const jsonOf =
  <Answer>(isAnswer: (body: unknown) => body is Answer) =>
  async (response: Response): Promise<Answer | null> => {
    const body: unknown = await response.json();
    return isAnswer(body) ? body : null;
  };

const nothing = async () => ({ kind: "done" }) as const;

/**
 * @param after - the `next` of the part before, null for the start
 * @throws `WantedListUnread`, which says why
 */
export async function fetchWantedRows(
  after: number | null
): Promise<WantedRows> {
  const query = after === null ? "" : `?after=${after}`;
  const answer = await send(
    `${ITEMS}${query}`,
    { method: "GET" },
    jsonOf(isRows)
  );
  if ("kind" in answer) throw new WantedListUnread(answer.why);
  return answer;
}

/** Adds a card. `listed`: the list already held this wish, and did not change. */
export const addWanted = (
  request: Partial<WantedCardRequest> & Pick<WantedCardRequest, "scryfallId">
): Promise<WantedAdded | WantedRefused> =>
  send(ITEMS, { method: "POST", body: request }, jsonOf(isAdded));

/** Changes an item: send only what the player changed, so that another tab's change stays. */
export const changeWanted = (
  id: string,
  { scryfallId, fields }: WantedItemChange
): Promise<WantedChanged | WantedRefused> =>
  send(
    itemUrl(id),
    { method: "PATCH", body: { ...fields, scryfallId } },
    jsonOf(isChanged)
  );

/** Moves an item right after another, or first for null. */
export const placeWanted = (
  id: string,
  after: string | null
): Promise<{ readonly kind: "done" } | WantedRefused> =>
  send(`${itemUrl(id)}/place`, { method: "PUT", body: { after } }, nothing);

/** Removes an item; one that is gone already is removed too. */
export const removeWanted = (
  id: string
): Promise<{ readonly kind: "done" } | WantedRefused> =>
  send(itemUrl(id), { method: "DELETE" }, nothing);
