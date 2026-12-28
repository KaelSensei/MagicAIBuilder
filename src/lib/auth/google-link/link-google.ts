/**
 * Links a Google account to the account that is signed in, in two steps with
 * Google's page between them (I-61 requirement 10.1), and decides what any
 * answer from Google may do.
 *
 * Identity context, application. **Only this module joins an identity to an
 * account that exists.** Auth.js would link one to whatever session the browser
 * holds, without a proof (`handleLoginOrRegister` in @auth/core 0.41.3, read
 * 2026-12-28): a stolen session would make itself a way in for good. So Auth.js
 * goes on only when nothing is left to link: to sign in to an account that has
 * the identity, or to make a new one.
 *
 * **The first step needs a recent proof** of who is there, which its caller
 * checks. The `state` of that very round trip is then the ticket: Auth.js binds
 * it to the browser, and its digest is kept as a challenge that belongs to the
 * session, lasts five minutes and serves once.
 *
 * @module auth/google-link/link-google
 */
import { createHash } from "node:crypto";
import type { Profile } from "next-auth";
import {
  challengeFor,
  serves,
  type ChallengePurpose,
} from "@/lib/auth/passkeys/challenge";
import type { ChallengeStore } from "@/lib/auth/passkeys/challenge-store";
import type { ChangePlace } from "@/lib/auth/password-change/password-change-store";
import type { SessionKey } from "@/lib/auth/session-registry/session-store";
import { verifiedAddressIn } from "./google-claim";
import type { GoogleLinkStore, LinkResult } from "./google-link-store";
import type { LinkOutcome } from "./link-outcome";

/** The state as the database keeps it: nobody can turn it back. */
function ticketOf(state: string): string {
  return createHash("sha256").update(state).digest("base64url");
}

const linkFor = (holder: SessionKey): ChallengePurpose => ({
  kind: "google-link",
  holder,
});

/** What the first step needs from the outside. */
export interface LinkStartPorts {
  /**
   * Prepares a sign-in with Google and gives the browser its cookies.
   *
   * @returns the address of Google's page, or of an error page
   */
  readonly prepareGoogle: () => Promise<string>;
  readonly challenges: Pick<ChallengeStore, "issue">;
  readonly now: () => Date;
}

/** What came of asking to link. */
export type LinkStart =
  | { readonly status: "ready"; readonly url: string }
  /** Google is not configured, or the challenges have no table yet. */
  | { readonly status: "unavailable" };

/** @throws when Google or the store does not answer */
export async function startGoogleLink(
  { prepareGoogle, challenges, now }: LinkStartPorts,
  holder: SessionKey
): Promise<LinkStart> {
  const url = await prepareGoogle();
  const state = URL.canParse(url)
    ? new URL(url).searchParams.get("state")
    : null;
  if (state === null) return { status: "unavailable" };

  const at = now();
  const isKept = await challenges.issue(
    challengeFor(ticketOf(state), linkFor(holder), at),
    at
  );
  return isKept ? { status: "ready", url } : { status: "unavailable" };
}

/** What Google answered, and the session the browser holds. */
export interface GoogleAnswer {
  /** Auth.js has checked it against the browser's cookie. */
  readonly state: string | null;
  /** The session that stands in this browser, or null. */
  readonly holder: SessionKey | null;
  readonly googleId: string;
  readonly profile: Profile | undefined;
  /** The account that has the identity, or an id no account has. */
  readonly openedUserId: string | undefined;
}

/** What the decision needs from the outside. */
export interface GoogleAnswerPorts {
  readonly challenges: Pick<ChallengeStore, "consume">;
  readonly links: Pick<GoogleLinkStore, "link">;
  readonly placeOf: (userId: string) => ChangePlace;
  readonly now: () => Date;
  readonly onFailure: (action: string, error: unknown) => void;
}

/** What the answer may do. */
export type GoogleVerdict =
  /** Auth.js may sign in to the account that has the identity, or make one. */
  | { readonly kind: "sign-in" }
  /** The browser is signed in to an account that does not have the identity. */
  | { readonly kind: "other-account" }
  /** It was asked for in Settings: it opens no session, whatever came of it. */
  | { readonly kind: "link"; readonly outcome: LinkOutcome };

/** @throws when the store does not say whether the answer was asked for */
export async function judgeGoogleAnswer(
  ports: GoogleAnswerPorts,
  answer: GoogleAnswer
): Promise<GoogleVerdict> {
  const { state, holder, openedUserId } = answer;
  // Spent first, whoever shows it: it cannot be tried again.
  const asked =
    state === null ? null : await ports.challenges.consume(ticketOf(state));
  if (asked === null) {
    return holder === null || holder.userId === openedUserId
      ? { kind: "sign-in" }
      : { kind: "other-account" };
  }
  if (holder === null || !serves(asked, linkFor(holder), ports.now())) {
    return { kind: "link", outcome: "expired" };
  }
  try {
    const { userId } = holder;
    const result = await ports.links.link({
      userId,
      googleId: answer.googleId,
      verifiedAddress: verifiedAddressIn(answer.profile),
      place: ports.placeOf(userId),
      at: ports.now(),
    });
    return { kind: "link", outcome: OUTCOME[result] };
  } catch (error) {
    ports.onFailure("link", error);
    return { kind: "link", outcome: "failed" };
  }
}

const OUTCOME: Readonly<Record<LinkResult, LinkOutcome>> = {
  linked: "linked",
  "already-linked": "already-linked",
  taken: "refused",
  // Deleted since the session was checked: the page asks to sign in.
  "no-account": "expired",
};

/**
 * Spends the ticket of a round trip that failed before anyone could judge it.
 *
 * @returns whether it was asked for in Settings
 */
export async function spendTicket(
  challenges: Pick<ChallengeStore, "consume">,
  state: string
): Promise<boolean> {
  return (await challenges.consume(ticketOf(state))) !== null;
}

/** What noting a verified address needs from the outside. */
export interface VerifiedSignInPorts extends Pick<
  GoogleAnswerPorts,
  "placeOf" | "now" | "onFailure"
> {
  readonly links: Pick<GoogleLinkStore, "noteVerified">;
}

/**
 * Notes, after a sign-in with Google, that it vouches for the account's own
 * address (requirement 6.4). A failure is logged and holds nobody back: the
 * next sign-in notes it.
 */
export async function noteVerifiedSignIn(
  { links, placeOf, now, onFailure }: VerifiedSignInPorts,
  userId: string,
  profile: Profile | undefined
): Promise<void> {
  const address = verifiedAddressIn(profile);
  if (address === null) return;
  try {
    const place = placeOf(userId);
    await links.noteVerified({ userId, address, place, at: now() });
  } catch (error) {
    onFailure("verify", error);
  }
}
