/**
 * The browser's requests about deck folders: list, create, rename, delete, and
 * move decks into one.
 *
 * Deck building (client side). Every function answers and none rejects: a
 * request the network lost reads as a refusal, so a caller always gets its
 * buttons back and has something to tell the player (I-01's error state).
 * Not responsible for: the wording (`DeckFolderControls`) nor the rules
 * (`/api/deck-folders`, `/api/decks/folders`).
 *
 * @module deck/deck-folder-client
 */

/** A folder as the library's controls list it. */
export interface DeckFolderOption {
  readonly id: string;
  readonly name: string;
}

/**
 * Why a change to a folder was refused, as far as the player can act on it:
 * `name-taken`, another of their folders has the name; `missing`, the folder
 * is gone, deleted from another tab; `signed-out`, the session ended;
 * `failed`, anything else, which may pass.
 */
export type FolderRefusal = "name-taken" | "missing" | "signed-out" | "failed";

/** The most decks one move takes (`BulkMoveSchema` in `api/decks/folders/route.ts`). */
const MAX_DECKS_PER_MOVE = 100;

/** The statuses the player can act on; any other one is `failed`. */
const REFUSAL_BY_STATUS: ReadonlyMap<number, FolderRefusal> = new Map([
  [401, "signed-out"],
  [404, "missing"],
  [409, "name-taken"],
]);

/** Sends a request; null when the network lost it. */
async function send(
  path: string,
  method: "GET" | "POST" | "PATCH" | "DELETE",
  body?: unknown
): Promise<Response | null> {
  try {
    return await fetch(path, {
      method,
      ...(body !== undefined && {
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      }),
    });
  } catch {
    return null;
  }
}

/**
 * Reads why a folder route refused a change; the folders of saved public decks
 * answer the same statuses.
 *
 * @param status - the HTTP status of the refusal; 0 when no answer came
 */
export function folderRefusalOfStatus(status: number): FolderRefusal {
  return REFUSAL_BY_STATUS.get(status) ?? "failed";
}

/** Reads the answer to a change: null when it was made. */
function refusalOf(response: Response | null): FolderRefusal | null {
  return response?.ok ? null : folderRefusalOfStatus(response?.status ?? 0);
}

function isFolder(value: unknown): value is DeckFolderOption {
  return (
    typeof value === "object" &&
    value !== null &&
    "id" in value &&
    typeof value.id === "string" &&
    "name" in value &&
    typeof value.name === "string"
  );
}

/**
 * Lists the player's folders.
 *
 * @returns the folders by name, or null when they could not be read
 */
export async function fetchDeckFolders(): Promise<
  readonly DeckFolderOption[] | null
> {
  const response = await send("/api/deck-folders", "GET");
  if (!response?.ok) return null;
  const body: unknown = await response.json().catch(() => null);
  if (
    typeof body !== "object" ||
    body === null ||
    !("folders" in body) ||
    !Array.isArray(body.folders)
  )
    return null;
  return body.folders.filter(isFolder);
}

/** Creates a folder; answers null once it exists, or why it does not. */
export async function createDeckFolder(
  name: string
): Promise<FolderRefusal | null> {
  return refusalOf(await send("/api/deck-folders", "POST", { name }));
}

/** Renames a folder; answers null once done, or why it kept its name. */
export async function renameDeckFolder(
  folderId: string,
  name: string
): Promise<FolderRefusal | null> {
  return refusalOf(
    await send(`/api/deck-folders/${folderId}`, "PATCH", { name })
  );
}

/** Deletes a folder, whose decks become unfiled; answers null once done, or why it is still there. */
export async function deleteDeckFolder(
  folderId: string
): Promise<FolderRefusal | null> {
  return refusalOf(await send(`/api/deck-folders/${folderId}`, "DELETE"));
}

/** The ids in lists one move accepts. */
function moveBatches(
  deckIds: readonly string[]
): readonly (readonly string[])[] {
  const count = Math.ceil(deckIds.length / MAX_DECKS_PER_MOVE);
  return Array.from({ length: count }, (_, index) =>
    deckIds.slice(index * MAX_DECKS_PER_MOVE, (index + 1) * MAX_DECKS_PER_MOVE)
  );
}

/**
 * Moves decks, however many, in as many requests as the route needs.
 *
 * @param deckIds - the decks to move
 * @param folderId - the folder; null takes the decks out of theirs
 * @returns the decks that did not move
 */
export async function moveDecksToFolder(
  deckIds: readonly string[],
  folderId: string | null
): Promise<readonly string[]> {
  const refused = await Promise.all(
    moveBatches(deckIds).map(async (batch) => {
      const response = await send("/api/decks/folders", "PATCH", {
        deckIds: batch,
        folderId,
      });
      return response?.ok ? [] : batch;
    })
  );
  return refused.flat();
}
