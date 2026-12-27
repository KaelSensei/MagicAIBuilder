/**
 * `/api/user/whats-new-seen`: what is new for the signed-in player since the
 * page last showed them the release notes (I-52 requirement 1.8).
 *
 * Site context. Session only. `GET` writes nothing; `POST` only moves the
 * account forward.
 *
 * @module api/user/whats-new-seen
 */
import { RELEASES } from "@/content/whats-new/releases";
import { requireAuth } from "@/lib/auth/helpers";
import { seenReleaseStore } from "@/lib/whats-new/prisma-seen-release-store";
import { whatsNewSeenHandlers } from "./whats-new-seen-handlers";

const handlers = whatsNewSeenHandlers({
  requireAuth,
  store: seenReleaseStore,
  releases: RELEASES,
  now: () => new Date(),
});

/** GET /api/user/whats-new-seen: `{ "newVersions": ["0.3.0"] }`. */
export async function GET() {
  return handlers.GET();
}

/** POST /api/user/whats-new-seen: `{ "version": "0.3.0" }`, the newest release the page showed. */
export async function POST(request: Request) {
  return handlers.POST(request);
}
