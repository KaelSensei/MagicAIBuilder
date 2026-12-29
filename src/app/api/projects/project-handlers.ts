/**
 * The handlers of `/api/projects`, built on the ports each route gives them, so their tests run the
 * real use cases on an in-memory store.
 *
 * Deck building context, HTTP edge. A project is private to the session's account, which is the only
 * player any of them names.
 *
 * @module api/projects/project-handlers
 */
import type { NextResponse } from "next/server";
import { readJsonBody } from "@/lib/api/json-body";
import type { RouteParams } from "@/lib/api/route-kit";
import {
  newProjectSchema,
  renameSchema,
  rowIdSchema,
  slotRequestSchema,
} from "@/lib/deck/projects/project-request-schemas";
import {
  answer,
  asPlayer,
  done,
  invalid,
  overBudget,
  refuse,
  type ProjectRoutePorts,
} from "./project-route-kit";

type ProjectParams = RouteParams<"id">;
type SlotParams = RouteParams<"id" | "key">;

/** @returns `GET`: 200 with the player's projects. `POST`: 201 with the new project's id. */
export function projectsHandlers(ports: Omit<ProjectRoutePorts, "spendPlan">): {
  readonly GET: () => Promise<NextResponse>;
  readonly POST: (request: Request) => Promise<NextResponse>;
} {
  const { projects, spendEdit, spendRead } = ports;
  return {
    GET: () =>
      asPlayer(ports, "GET /api/projects", async (userId) => {
        const refused = await overBudget(spendRead, userId);
        if (refused) return refused;
        return answer({ projects: await projects.list(userId) });
      }),

    POST: (request) =>
      asPlayer(ports, "POST /api/projects", async (userId) => {
        const refused = await overBudget(spendEdit, userId);
        if (refused) return refused;
        const body = await readJsonBody(request);
        if (!body.ok) return body.response;
        const sent = newProjectSchema.safeParse(body.value);
        if (!sent.success) return invalid();

        const id = await projects.create(userId, sent.data);
        return id === null ? refuse({ why: "full" }) : answer({ id }, 201);
      }),
  };
}

/** @returns `GET`: 200 with the project. `PATCH`: 204 once renamed. `DELETE`: 204, project or not. */
export function projectHandlers(ports: Omit<ProjectRoutePorts, "spendPlan">): {
  readonly GET: (
    request: Request,
    context: ProjectParams
  ) => Promise<NextResponse>;
  readonly PATCH: (
    request: Request,
    context: ProjectParams
  ) => Promise<NextResponse>;
  readonly DELETE: (
    request: Request,
    context: ProjectParams
  ) => Promise<NextResponse>;
} {
  const { projects, spendEdit, spendRead } = ports;
  return {
    GET: (_request, { params }) =>
      asPlayer(ports, "GET /api/projects/[id]", async (userId) => {
        const refused = await overBudget(spendRead, userId);
        if (refused) return refused;
        const id = rowIdSchema.safeParse((await params).id);
        const project = id.success
          ? await projects.read(userId, id.data)
          : null;
        return project ? answer(project) : refuse({ why: "notFound" });
      }),

    PATCH: (request, { params }) =>
      asPlayer(ports, "PATCH /api/projects/[id]", async (userId) => {
        const refused = await overBudget(spendEdit, userId);
        if (refused) return refused;
        const body = await readJsonBody(request);
        if (!body.ok) return body.response;
        const sent = renameSchema.safeParse(body.value);
        if (!sent.success) return invalid();
        const id = rowIdSchema.safeParse((await params).id);

        const isRenamed =
          id.success &&
          (await projects.rename(userId, id.data, sent.data.name));
        return isRenamed ? done() : refuse({ why: "notFound" });
      }),

    DELETE: (_request, { params }) =>
      asPlayer(ports, "DELETE /api/projects/[id]", async (userId) => {
        const refused = await overBudget(spendEdit, userId);
        if (refused) return refused;
        const id = rowIdSchema.safeParse((await params).id);
        if (id.success) await projects.remove(userId, id.data);
        return done();
      }),
  };
}

/** @returns `PATCH`: 200 with the whole project, since a pin may also empty another slot. */
export function projectSlotHandlers(
  ports: Omit<ProjectRoutePorts, "spendRead">
): {
  readonly PATCH: (
    request: Request,
    context: SlotParams
  ) => Promise<NextResponse>;
} {
  const { projects, spendEdit, spendPlan } = ports;
  return {
    PATCH: (request, { params }) =>
      asPlayer(
        ports,
        "PATCH /api/projects/[id]/slots/[key]",
        async (userId) => {
          const body = await readJsonBody(request);
          if (!body.ok) return body.response;
          const sent = slotRequestSchema.safeParse(body.value);
          if (!sent.success) return invalid();
          const asksScryfall =
            sent.data.kind === "plan" && sent.data.plan !== null;
          const refused = await overBudget(
            asksScryfall ? spendPlan : spendEdit,
            userId
          );
          if (refused) return refused;
          const { id: sentId, key } = await params;
          const id = rowIdSchema.safeParse(sentId);
          if (!id.success) return refuse({ why: "notFound" });

          const outcome = await projects.decide(
            userId,
            { projectId: id.data, key },
            sent.data
          );
          if (outcome.kind === "decided") return answer(outcome.project);
          const { kind: _kind, ...refusal } = outcome;
          return refuse(refusal);
        }
      ),
  };
}
