/**
 * What the browser asks of the player's deck projects (I-113 slice 2).
 *
 * Deck building context, browser only. No request throws: one that is refused says why, in a word
 * the page has a sentence for. The routes' own `error` texts are English and never shown.
 *
 * @module deck/projects/project-requests
 */
import { withRequestDeadline } from "@/lib/async/request-deadline";
import type { IdentityColor } from "@/lib/deck/player-stats";
import { inWubrgOrder } from "@/lib/deck/project-fill";
import { isRecord } from "@/lib/guards";
import type { NewDeckProject } from "./deck-project";
import type { SlotRequest } from "./slot-changes";
import type { ProjectSummary, ProjectView } from "./project-view";

/** The reasons the routes give that need nothing more to be said. */
const REASONS = [
  "notReady",
  "notFound",
  "full",
  "deckGone",
  "deckDoesNotFit",
  "cardGone",
  "cardUnknown",
  "notACommander",
] as const;

/** Why a request came to nothing. */
export type ProjectRefusal =
  | {
      readonly why:
        (typeof REASONS)[number] | "signedOut" | "tooMany" | "failed";
    }
  | {
      readonly why: "commanderDoesNotFit";
      readonly identity: readonly IdentityColor[];
    };

/** A request that came to nothing. */
export interface ProjectRefused {
  readonly kind: "refused";
  readonly refusal: ProjectRefusal;
}

/** A request that was answered. */
export interface ProjectAnswer<Value> {
  readonly kind: "answered";
  readonly value: Value;
}

export type ProjectOutcome<Value> = ProjectAnswer<Value> | ProjectRefused;

const PROJECTS = "/api/projects";
const projectUrl = (id: string) => `${PROJECTS}/${encodeURIComponent(id)}`;

const refused = (refusal: ProjectRefusal): ProjectRefused => ({
  kind: "refused",
  refusal,
});

async function refusalOf(response: Response): Promise<ProjectRefusal> {
  if (response.status === 401) return { why: "signedOut" };
  if (response.status === 429) return { why: "tooMany" };
  const body: unknown = await response.json().catch(() => null);
  if (!isRecord(body)) return { why: "failed" };
  if (body.reason === "commanderDoesNotFit" && Array.isArray(body.identity)) {
    return {
      why: "commanderDoesNotFit",
      identity: inWubrgOrder(body.identity),
    };
  }
  return { why: REASONS.find((known) => known === body.reason) ?? "failed" };
}

/** Sends one request and reads its answer. No answer in time, or one of another shape, is `failed`. */
async function send<Value>(
  url: string,
  init: { readonly method: string; readonly body?: object },
  read: (response: Response) => Promise<Value | null>
): Promise<ProjectOutcome<Value>> {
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
      if (!response.ok) return refused(await refusalOf(response));
      const value = await read(response);
      return value === null
        ? refused({ why: "failed" })
        : { kind: "answered", value };
    });
  } catch {
    return refused({ why: "failed" });
  }
}

// The routes and the pages are deployed together: the shape is checked, not each field.
const isProject = (body: unknown): body is ProjectView =>
  isRecord(body) && Array.isArray(body.slots) && isRecord(body.progress);
const isList = (
  body: unknown
): body is { readonly projects: readonly ProjectSummary[] } =>
  isRecord(body) && Array.isArray(body.projects);

async function projectIn(response: Response): Promise<ProjectView | null> {
  const body: unknown = await response.json();
  return isProject(body) ? body : null;
}

const nothing = async () => true as const;

/** The player's projects, the first created first. */
export const fetchProjects = (): Promise<
  ProjectOutcome<readonly ProjectSummary[]>
> =>
  send(PROJECTS, { method: "GET" }, async (response) => {
    const body: unknown = await response.json();
    return isList(body) ? body.projects : null;
  });

export const fetchProject = (
  id: string
): Promise<ProjectOutcome<ProjectView>> =>
  send(projectUrl(id), { method: "GET" }, projectIn);

/** @returns the new project's id */
export const createProject = (
  project: NewDeckProject
): Promise<ProjectOutcome<string>> =>
  send(PROJECTS, { method: "POST", body: project }, async (response) => {
    const body: unknown = await response.json();
    return isRecord(body) && typeof body.id === "string" ? body.id : null;
  });

export const renameProject = (
  id: string,
  name: string
): Promise<ProjectOutcome<true>> =>
  send(projectUrl(id), { method: "PATCH", body: { name } }, nothing);

/** Deletes a project; one that is gone already is deleted too. */
export const deleteProject = (id: string): Promise<ProjectOutcome<true>> =>
  send(projectUrl(id), { method: "DELETE" }, nothing);

/** Decides what a slot holds. @returns the whole project after it */
export const decideSlot = (
  id: string,
  slotKey: string,
  request: SlotRequest
): Promise<ProjectOutcome<ProjectView>> =>
  send(
    `${projectUrl(id)}/slots/${encodeURIComponent(slotKey)}`,
    { method: "PATCH", body: request },
    projectIn
  );
