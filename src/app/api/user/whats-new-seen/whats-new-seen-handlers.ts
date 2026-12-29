/**
 * The handlers of `/api/user/whats-new-seen`, built on the ports the route
 * gives them, so their tests run the real rules on an in-memory store.
 *
 * Site context, HTTP edge. The page and its feed are the same for everybody
 * and cached; this is the personal part, which no cache may keep. The page says
 * which version it showed, because a tab may be older than the server, and the
 * server decides whether that moves the account forward.
 *
 * @module api/user/whats-new-seen/whats-new-seen-handlers
 */
import { NextResponse } from "next/server";
import { z } from "zod";
import { readJsonBody } from "@/lib/api/json-body";
import { jsonError, logRouteFailure } from "@/lib/api/route-kit";
import type { requireAuth } from "@/lib/auth/helpers";
import {
  newReleaseVersions,
  versionsBefore,
} from "@/lib/whats-new/new-releases";
import type { NewReleases } from "@/lib/whats-new/new-releases-request";
import type { Release } from "@/lib/whats-new/release-note";
import type { SeenReleaseStore } from "@/lib/whats-new/seen-release-store";

/** What the handlers need of the app. */
export interface WhatsNewSeenPorts {
  /** The signed-in account, or the answer that refuses a guest. */
  readonly requireAuth: typeof requireAuth;
  readonly store: SeenReleaseStore;
  /** The releases this server knows, newest first. */
  readonly releases: readonly Pick<Release, "version" | "releasedOn">[];
  readonly now: () => Date;
}

const PRIVATE = { "Cache-Control": "private, no-store" } as const;

const shownSchema = z.strictObject({ version: z.string() });

/**
 * @returns `GET`: 200 with the versions new for the account, none when the
 *   store cannot tell. `POST`: 204 once the version shown is kept, or was
 *   already behind; 400 for a version this server does not know. Both: 401 for
 *   a guest, 500 when the database fails.
 */
export function whatsNewSeenHandlers(ports: WhatsNewSeenPorts): {
  readonly GET: () => Promise<NextResponse>;
  readonly POST: (request: Request) => Promise<NextResponse>;
} {
  const { requireAuth, store, releases, now } = ports;
  return {
    async GET() {
      try {
        const auth = await requireAuth();
        if (auth.error) return auth.error;

        const { id, createdAt: joinedAt } = auth.session.user;
        const seen = await store.read(id);
        const answer: NewReleases = {
          newVersions:
            seen === null
              ? []
              : newReleaseVersions(releases, { ...seen, joinedAt }, now()),
        };
        return NextResponse.json(answer, { headers: PRIVATE });
      } catch (error) {
        logRouteFailure(error, "GET /api/user/whats-new-seen");
        return jsonError(500, "Could not read what is new");
      }
    },
    async POST(request) {
      try {
        const auth = await requireAuth();
        if (auth.error) return auth.error;

        const body = await readJsonBody(request);
        if (!body.ok) return body.response;
        const shown = shownSchema.safeParse(body.value);
        if (
          !shown.success ||
          !releases.some(({ version }) => version === shown.data.version)
        ) {
          return jsonError(400, "Unknown version");
        }

        const { version } = shown.data;
        await store.markSeen(auth.session.user.id, {
          version,
          olderVersions: versionsBefore(releases, version),
        });
        return new NextResponse(null, { status: 204, headers: PRIVATE });
      } catch (error) {
        logRouteFailure(error, "POST /api/user/whats-new-seen");
        return jsonError(500, "Could not keep what was seen");
      }
    },
  };
}
