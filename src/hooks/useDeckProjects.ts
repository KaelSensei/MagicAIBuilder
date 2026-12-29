"use client";
/**
 * The deck projects of the two pages: the list, and one project with the player's writes to it
 * (I-113 slice 2).
 *
 * Deck building context, client. Both are read at each visit: the player's decks may have changed
 * since. A slot shows what the server last confirmed; decisions are sent one after the other, so that
 * the last answer is the last decision's.
 *
 * @module hooks/useDeckProjects
 */
import { useCallback, useRef } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { SlotRequest } from "@/lib/deck/projects/slot-changes";
import {
  decideSlot,
  fetchProject,
  fetchProjects,
  renameProject,
  type ProjectOutcome,
  type ProjectRefusal,
} from "@/lib/deck/projects/project-requests";
import type { ProjectView } from "@/lib/deck/projects/project-view";

const PROJECTS_KEY = ["deck-projects"] as const;

/** Read at each visit, and again only when the player asks. */
const AT_EACH_VISIT = {
  retry: false,
  gcTime: 0,
  refetchOnWindowFocus: false,
  refetchOnReconnect: false,
} as const;

/** A project or the list could not be read. */
class ProjectsUnread extends Error {
  constructor(readonly refusal: ProjectRefusal) {
    super(`The deck projects were not read: ${refusal.why}`);
    this.name = "ProjectsUnread";
  }
}

async function readOrThrow<Value>(
  asked: Promise<ProjectOutcome<Value>>
): Promise<Value> {
  const outcome = await asked;
  if (outcome.kind === "refused") throw new ProjectsUnread(outcome.refusal);
  return outcome.value;
}

function unreadReason(error: Error | null): ProjectRefusal["why"] | null {
  if (error === null) return null;
  return error instanceof ProjectsUnread ? error.refusal.why : "failed";
}

/** The player's projects. */
export function useProjectList() {
  const query = useQuery({
    ...AT_EACH_VISIT,
    queryKey: PROJECTS_KEY,
    queryFn: () => readOrThrow(fetchProjects()),
  });
  return {
    projects: query.data,
    /** Why the list could not be read, null while it can. */
    unread: unreadReason(query.error),
    retry: () => void query.refetch(),
  };
}

/** Decides what a slot holds. @returns why it was refused, or null once the page shows it */
export type DecideSlot = (
  slotKey: string,
  request: SlotRequest
) => Promise<ProjectRefusal | null>;

/** One project, and its writes. */
export function useProject(id: string) {
  const client = useQueryClient();
  const lastWrite = useRef<Promise<unknown>>(Promise.resolve());
  const query = useQuery({
    ...AT_EACH_VISIT,
    queryKey: [...PROJECTS_KEY, id],
    queryFn: () => readOrThrow(fetchProject(id)),
  });

  const decide = useCallback<DecideSlot>(
    (slotKey, request) => {
      const answer = lastWrite.current.then(async () => {
        const outcome = await decideSlot(id, slotKey, request);
        if (outcome.kind === "refused") return outcome.refusal;
        client.setQueryData([...PROJECTS_KEY, id], outcome.value);
        return null;
      });
      lastWrite.current = answer;
      return answer;
    },
    [client, id]
  );

  const rename = useCallback(
    async (name: string): Promise<ProjectRefusal | null> => {
      const outcome = await renameProject(id, name);
      if (outcome.kind === "refused") return outcome.refusal;
      client.setQueryData<ProjectView>(
        [...PROJECTS_KEY, id],
        (project) => project && { ...project, name }
      );
      return null;
    },
    [client, id]
  );

  return {
    project: query.data,
    unread: unreadReason(query.error),
    retry: () => void query.refetch(),
    decide,
    rename,
  };
}
