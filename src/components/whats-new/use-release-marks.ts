"use client";
/**
 * What the release notes say of the reader's own visits (I-52 requirement 1.8):
 * new for a signed-in player, recent for a guest.
 *
 * Site context, browser side. The page is built once for everybody; this
 * arrives after it, and without it the page reads the same.
 *
 * @module components/whats-new/use-release-marks
 */
import { useContext, useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { SessionContext } from "next-auth/react";
import { useAccountId } from "@/hooks/useAccountId";
import { isRecentRelease } from "@/lib/whats-new/new-releases";
import {
  fetchNewVersions,
  reportShownVersion,
} from "@/lib/whats-new/new-releases-request";
import type { LocalizedRelease } from "@/lib/whats-new/release-note";

/** The mark a release may carry. */
export type ReleaseMark = "newForYou" | "recent";

/** The key of the versions new for an account, away from the page that shows them. */
function newVersionsKey(accountId: string | null) {
  return ["whats-new", "new-versions", accountId] as const;
}

/**
 * Whether something is new for the signed-in player. Counts nothing as seen.
 *
 * @returns false for a guest, and while the server has not answered
 */
export function useHasNewReleases(): boolean {
  const accountId = useAccountId();
  const { data } = useQuery({
    queryKey: newVersionsKey(accountId),
    queryFn: fetchNewVersions,
    enabled: accountId !== null,
    retry: false,
  });
  return data !== undefined && data.length > 0;
}

/**
 * The versions new at this visit. Once they are on screen, the server is told
 * the newest version shown, so that the next visit starts from it.
 */
function useNewVersionsOfThisVisit(
  newestShown: string | undefined
): readonly string[] {
  const accountId = useAccountId();
  const queryClient = useQueryClient();
  const { data } = useQuery({
    queryKey: ["whats-new", "visit", accountId],
    queryFn: fetchNewVersions,
    enabled: accountId !== null,
    retry: false,
    // One answer per visit: asked again, it would say that nothing is new.
    staleTime: Infinity,
    gcTime: 0,
  });

  useEffect(() => {
    if (data === undefined || newestShown === undefined) return;
    void reportShownVersion(newestShown).then(() => {
      queryClient.removeQueries({ queryKey: newVersionsKey(accountId) });
    });
  }, [accountId, data, newestShown, queryClient]);

  return data ?? [];
}

/**
 * The mark of each release for whoever reads the page.
 *
 * @param releases - every release of the page, newest first
 * @returns the mark of a release, or null: always null while the session or
 *   the server's answer is not known
 */
export function useReleaseMarks(
  releases: readonly LocalizedRelease[]
): (release: LocalizedRelease) => ReleaseMark | null {
  const isGuest = useContext(SessionContext)?.status === "unauthenticated";
  const newVersions = useNewVersionsOfThisVisit(releases[0]?.version);

  return ({ version, releasedOn }) => {
    if (newVersions.includes(version)) return "newForYou";
    return isGuest && isRecentRelease(releasedOn, new Date()) ? "recent" : null;
  };
}
