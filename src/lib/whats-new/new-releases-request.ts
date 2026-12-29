/**
 * What the pages ask `/api/user/whats-new-seen` (I-52 slice 7).
 *
 * Site context, browser side. A failure is never shown: without an answer the
 * release notes read as they do for everybody.
 *
 * @module whats-new/new-releases-request
 */
import { withRequestDeadline } from "@/lib/async/request-deadline";

const ROUTE = "/api/user/whats-new-seen";

/** What `GET /api/user/whats-new-seen` answers. */
export interface NewReleases {
  /** Newest first. */
  readonly newVersions: readonly string[];
}

/** The versions in an answer. Checked by hand: a schema library would weigh on the deck library. */
function versionsIn(body: unknown): readonly string[] {
  if (
    typeof body !== "object" ||
    body === null ||
    !("newVersions" in body) ||
    !Array.isArray(body.newVersions)
  ) {
    throw new Error("Unexpected answer");
  }
  return body.newVersions.filter((version) => typeof version === "string");
}

/**
 * The versions new for the signed-in player.
 *
 * @throws when the server does not answer in time, or not as agreed
 */
export function fetchNewVersions(): Promise<readonly string[]> {
  return withRequestDeadline(async (signal) => {
    const response = await fetch(ROUTE, { cache: "no-store", signal });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return versionsIn(await response.json());
  });
}

/**
 * Tells the server the newest version the page showed. A report that is lost
 * leaves the notes new until the next visit. Never rejects.
 */
export async function reportShownVersion(version: string): Promise<void> {
  await fetch(ROUTE, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ version }),
    // It must arrive even when the player leaves the page at once.
    keepalive: true,
  }).catch(() => null);
}
