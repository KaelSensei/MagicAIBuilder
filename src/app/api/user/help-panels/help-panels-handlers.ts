/**
 * The handlers of `/api/user/help-panels`, built on the ports the route gives
 * them, so their tests run the real rules on an in-memory store.
 *
 * Site context, HTTP edge.
 *
 * @module api/user/help-panels/help-panels-handlers
 */
import { NextResponse } from "next/server";
import { z } from "zod";
import { readJsonBody } from "@/lib/api/json-body";
import { jsonError, logRouteFailure } from "@/lib/api/route-kit";
import type { requireAuth } from "@/lib/auth/helpers";
import { HELP_PANELS } from "@/lib/help/help-panels";
import type {
  DismissedPanelsAnswer,
  PanelChange,
  PanelChangeAnswer,
} from "@/lib/help/help-panel-requests";
import type { PanelDismissalStore } from "@/lib/help/panel-dismissal-store";

/** What the handlers need of the app. */
export interface HelpPanelsPorts {
  /** The signed-in account, or the answer that refuses a guest. */
  readonly requireAuth: typeof requireAuth;
  readonly store: PanelDismissalStore;
}

const PRIVATE = { "Cache-Control": "private, no-store" } as const;

const changeSchema: z.ZodType<PanelChange> = z.union([
  z.strictObject({ dismiss: z.enum(HELP_PANELS) }),
  z.strictObject({ showAgain: z.literal(true) }),
]);

/**
 * @returns `GET`: 200 with the panels the account dismissed, null while the
 *   store cannot tell. `PUT`: 200 with whether the change is kept; 400 for
 *   anything but one dismissal or "show again". Both: 401 for a guest, 500 when
 *   the database fails.
 */
export function helpPanelsHandlers({ requireAuth, store }: HelpPanelsPorts): {
  readonly GET: () => Promise<NextResponse>;
  readonly PUT: (request: Request) => Promise<NextResponse>;
} {
  return {
    async GET() {
      try {
        const auth = await requireAuth();
        if (auth.error) return auth.error;

        const answer: DismissedPanelsAnswer = {
          dismissed: await store.read(auth.session.user.id),
        };
        return NextResponse.json(answer, { headers: PRIVATE });
      } catch (error) {
        logRouteFailure(error, "GET /api/user/help-panels");
        return jsonError(500, "Could not read the help panels");
      }
    },
    async PUT(request) {
      try {
        const auth = await requireAuth();
        if (auth.error) return auth.error;

        const body = await readJsonBody(request);
        if (!body.ok) return body.response;
        const change = changeSchema.safeParse(body.value);
        if (!change.success) return jsonError(400, "Unknown help panel");

        const { id } = auth.session.user;
        const answer: PanelChangeAnswer = {
          kept:
            "dismiss" in change.data
              ? await store.dismiss(id, change.data.dismiss)
              : await store.showAgain(id),
        };
        return NextResponse.json(answer, { headers: PRIVATE });
      } catch (error) {
        logRouteFailure(error, "PUT /api/user/help-panels");
        return jsonError(500, "Could not change the help panels");
      }
    },
  };
}
