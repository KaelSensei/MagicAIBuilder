"use client";
/**
 * What Google's round trip came to, as the address says it when the browser
 * comes back to Settings → Security.
 *
 * @module components/settings/security/useLinkOutcome
 */
import { useEffect, useState, type RefObject } from "react";
import {
  LINK_OUTCOME_PARAM,
  linkOutcomeIn,
  type LinkOutcome,
} from "@/lib/auth/google-link/link-outcome";

/**
 * Reads the outcome once, takes it off the address, so that a reload does not
 * say it again, and moves the keyboard to the section it is about.
 *
 * Only for a part of the page that the browser renders, never the server.
 *
 * @returns null when the browser does not come back from Google
 */
export function useLinkOutcome(
  headingRef: RefObject<HTMLElement | null>
): LinkOutcome | null {
  const [outcome] = useState(() =>
    linkOutcomeIn(
      new URLSearchParams(window.location.search).get(LINK_OUTCOME_PARAM)
    )
  );
  useEffect(() => {
    if (outcome === null) return;
    const url = new URL(window.location.href);
    url.searchParams.delete(LINK_OUTCOME_PARAM);
    window.history.replaceState(window.history.state, "", url);
    headingRef.current?.focus();
  }, [outcome, headingRef]);
  return outcome;
}
