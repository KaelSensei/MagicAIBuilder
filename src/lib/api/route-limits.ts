/**
 * The rate limit each verb of every API route spends.
 *
 * Production safety (I-05). The edge middleware does not see `/api`, so the
 * limit a handler checks is the only one it has. `route-limit-gaps.ts` fails the
 * test on a route or a verb missing here, and on a write open without a reason.
 * The numbers are in `lib/rate-limit/limits.ts`.
 *
 * Shared kernel, data. Not responsible for enforcing a
 * limit: `checkRateLimit` does.
 *
 * @module api/route-limits
 */
import type { RateLimitName } from "@/lib/rate-limit/limits";

/** The verbs a route file can answer, reads first. */
export const HTTP_VERBS = ["GET", "POST", "PUT", "PATCH", "DELETE"] as const;

/** One of {@link HTTP_VERBS}. */
export type HttpVerb = (typeof HTTP_VERBS)[number];

/** The verb checks these limits, each on its own. */
export interface LimitedVerb {
  readonly kind: "limited";
  readonly limits: readonly RateLimitName[];
}

/** A read nobody counts. */
export interface OpenRead {
  readonly kind: "open-read";
}

/** A write nobody counts, and why that is acceptable. */
export interface OpenWrite {
  readonly kind: "open-write";
  readonly why: string;
}

/** What one verb of a route declares. */
export type VerbLimit = LimitedVerb | OpenRead | OpenWrite;

/** What each verb of each route declares, by the route's folder under `src/app/api`. */
export type RouteLimits = Readonly<
  Record<string, Readonly<Partial<Record<HttpVerb, VerbLimit>>>>
>;

const OPEN_READ: OpenRead = { kind: "open-read" };

const OWN_ROWS =
  "Private rows of the signed-in player, which the editors save at each change. What is missing is a cap on their number (I-05 M3), not a rate.";
const ONE_OWN_ROW =
  "One small row of the player's own, written over at each call.";
const REVOKING = "Taking a leaked key back must never have to wait.";
const ENDING_A_SESSION =
  "Ending a stranger's session must never have to wait. It ends each once, and first asks for a proof whose attempts are limited.";
const REMOVING_A_PASSKEY =
  "Taking away the passkey of a lost device must never have to wait. It removes each once, and first asks for a recent proof.";
const DELETING_A_COMMENT = "Removes one's own words, once each.";
const MODERATOR = "Behind the moderator role.";

function limited(...limits: readonly RateLimitName[]): LimitedVerb {
  return { kind: "limited", limits };
}

function openWrite(why: string): OpenWrite {
  return { kind: "open-write", why };
}

/**
 * Every API route, and what each of its verbs declares.
 *
 * Sign-in, the deletion of an account, a change of password and a password
 * given again also slow down per e-mail
 * (`PASSWORD_SLOWDOWN`, enforced by `lib/auth/password-attempt.ts`).
 */
export const ROUTE_LIMITS: RouteLimits = {
  "ai/allowance": { GET: OPEN_READ },
  "ai/build": { POST: limited("ai-build") },
  "ai/suggest": { POST: limited("ai-suggest") },
  "auth/[...nextauth]": {
    GET: OPEN_READ,
    POST: limited("sign-in-client", "passkey-sign-in", "second-step-client"),
  },
  "auth/passkey/options": { POST: limited("passkey-challenge") },
  "auth/signup": { POST: limited("signup") },
  "bug-reports": { POST: limited("bug-report-address", "bug-report-account") },
  "cache/cards": { GET: limited("cache-fill-cards") },
  "cache/search": { GET: limited("cache-fill-search") },
  "cards/platform": { GET: limited("cards-platform") },
  collection: { GET: OPEN_READ, POST: openWrite(OWN_ROWS) },
  "collection/[id]": {
    PATCH: openWrite(OWN_ROWS),
    DELETE: openWrite(OWN_ROWS),
  },
  "collection/acquisition-plan": { GET: OPEN_READ },
  "collection/commitments": { GET: OPEN_READ },
  "collection/import": { POST: limited("collection-import") },
  "collection/precon": { POST: limited("collection-precon") },
  "collection/usage": { GET: OPEN_READ },
  combos: { POST: limited("combos") },
  "community/card-packages": {
    GET: OPEN_READ,
    POST: limited("community-package"),
  },
  // Counted when the player's printing rule is asked, which costs Scryfall searches.
  "community/card-packages/[packageId]/apply": {
    POST: limited("deck-printings"),
  },
  "community/card-packages/[packageId]/preview": { POST: openWrite(OWN_ROWS) },
  "community/commanders/[slug]/decks": { GET: OPEN_READ },
  "community/deck-folders": { GET: OPEN_READ, POST: openWrite(OWN_ROWS) },
  "community/deck-folders/[folderId]": {
    PATCH: openWrite(OWN_ROWS),
    DELETE: openWrite(OWN_ROWS),
  },
  "community/decks/[id]/comments": {
    GET: OPEN_READ,
    POST: limited("community-comment"),
  },
  "community/decks/[id]/comments/[commentId]": {
    PATCH: limited("community-comment"),
    DELETE: openWrite(DELETING_A_COMMENT),
  },
  "community/decks/[id]/ratings": {
    GET: OPEN_READ,
    POST: limited("community-rating"),
    DELETE: limited("community-rating"),
  },
  "community/decks/[id]/save": {
    POST: openWrite(ONE_OWN_ROW),
    DELETE: openWrite(ONE_OWN_ROW),
  },
  "community/decks/[id]/vote": {
    GET: OPEN_READ,
    POST: limited("community-vote"),
    DELETE: limited("community-vote"),
  },
  "community/users/[username]/follow": {
    POST: limited("community-follow"),
    DELETE: limited("community-follow"),
  },
  "deck-folders": { GET: OPEN_READ, POST: openWrite(OWN_ROWS) },
  "deck-folders/[folderId]": {
    PATCH: openWrite(OWN_ROWS),
    DELETE: openWrite(OWN_ROWS),
  },
  "deck/[id]": { GET: limited("deck-read") },
  decks: { GET: OPEN_READ, POST: openWrite(OWN_ROWS) },
  "decks/[id]": {
    GET: OPEN_READ,
    PATCH: openWrite(OWN_ROWS),
    DELETE: openWrite(OWN_ROWS),
  },
  "decks/[id]/acquisition-intent": { GET: OPEN_READ, PUT: openWrite(OWN_ROWS) },
  "decks/[id]/build-cards": { GET: OPEN_READ },
  "decks/[id]/builds": {
    GET: OPEN_READ,
    POST: limited("deck-build", "deck-build-list"),
  },
  "decks/[id]/builds/[buildId]": {
    GET: OPEN_READ,
    PATCH: limited("deck-build"),
    DELETE: limited("deck-build"),
  },
  "decks/[id]/builds/[buildId]/cards": { PATCH: limited("deck-build-cards") },
  "decks/[id]/builds/[buildId]/make-main": { POST: limited("deck-build") },
  "decks/[id]/builds/[buildId]/promote": { POST: limited("deck-build") },
  "decks/[id]/builds/[buildId]/review": { POST: limited("deck-build-cards") },
  "decks/[id]/cards": {
    POST: openWrite(OWN_ROWS),
    PATCH: openWrite(OWN_ROWS),
    DELETE: openWrite(OWN_ROWS),
  },
  "decks/[id]/cards/[cardId]": {
    PATCH: openWrite(OWN_ROWS),
    DELETE: openWrite(OWN_ROWS),
  },
  "decks/[id]/change-sets": {
    GET: OPEN_READ,
    POST: limited("deck-change-set"),
  },
  "decks/[id]/change-sets/[changeSetId]/revert": {
    POST: limited("deck-change-set"),
  },
  "decks/[id]/command-zone": { PATCH: openWrite(OWN_ROWS) },
  "decks/[id]/completion": { GET: limited("deck-completion") },
  "decks/[id]/completion/substitute": { POST: limited("deck-substitute") },
  "decks/[id]/duplicate": { POST: openWrite(OWN_ROWS) },
  "decks/[id]/folder": { PATCH: openWrite(OWN_ROWS) },
  // Counted when the player's printing rule is asked, which costs Scryfall searches.
  "decks/[id]/fork": { POST: limited("deck-printings") },
  "decks/[id]/legality": { GET: OPEN_READ },
  "decks/[id]/printing-rule": {
    GET: OPEN_READ,
    PUT: openWrite(ONE_OWN_ROW),
    DELETE: openWrite(ONE_OWN_ROW),
  },
  "decks/[id]/printings/apply": { POST: limited("deck-change-set") },
  "decks/[id]/printings/preview": { POST: limited("deck-printings") },
  "decks/[id]/playtest-sessions": { GET: OPEN_READ, POST: openWrite(OWN_ROWS) },
  "decks/[id]/rule-zero": {
    GET: OPEN_READ,
    POST: openWrite(OWN_ROWS),
    PATCH: openWrite(OWN_ROWS),
  },
  "decks/[id]/share": {
    POST: openWrite(OWN_ROWS),
    DELETE: openWrite(OWN_ROWS),
  },
  "decks/[id]/theme": { PUT: openWrite(OWN_ROWS) },
  "decks/[id]/snapshots": { GET: OPEN_READ, POST: openWrite(OWN_ROWS) },
  "decks/[id]/snapshots/[snapshotId]": {
    GET: OPEN_READ,
    DELETE: openWrite(OWN_ROWS),
  },
  "decks/[id]/snapshots/[snapshotId]/cards": { GET: OPEN_READ },
  "decks/[id]/snapshots/[snapshotId]/restore": { POST: openWrite(OWN_ROWS) },
  "decks/folders": { PATCH: openWrite(OWN_ROWS) },
  "decks/near-duplicates": { GET: limited("deck-near-duplicates") },
  "decks/rules-changes": { GET: OPEN_READ },
  "decks/search": { GET: OPEN_READ },
  health: { GET: OPEN_READ },
  "import/moxfield-user": { POST: limited("import") },
  "import/url": { POST: limited("import") },
  "meta/[commanderSlug]": { GET: limited("meta") },
  "meta/[commanderSlug]/history": { GET: limited("meta-history") },
  "moderation/bug-reports": { PATCH: openWrite(MODERATOR) },
  "moderation/decisions": { GET: OPEN_READ, POST: openWrite(MODERATOR) },
  "moderation/reports": { GET: OPEN_READ, PATCH: openWrite(MODERATOR) },
  "precons/lines/[line]/comparison": { GET: limited("precon-comparison") },
  "printings/preview": { POST: limited("printing-preview") },
  "printings/resolve": { POST: limited("printing-resolve") },
  projects: {
    GET: limited("deck-project-read"),
    POST: limited("deck-project-edit"),
  },
  "projects/[id]": {
    GET: limited("deck-project-read"),
    PATCH: limited("deck-project-edit"),
    DELETE: limited("deck-project-edit"),
  },
  "projects/[id]/slots/[key]": {
    PATCH: limited("deck-project-edit", "deck-project-plan"),
  },
  "proxy-card-image": { GET: limited("proxy-card-image") },
  reports: { POST: limited("community-report") },
  "rules/commander": { GET: OPEN_READ },
  "search/translate": { GET: OPEN_READ, POST: limited("search-translate") },
  "share/[token]": { GET: OPEN_READ },
  "user/api-keys": { GET: OPEN_READ, POST: limited("api-key-create") },
  "user/api-keys/[id]": { DELETE: openWrite(REVOKING) },
  "user/export": { GET: limited("account-export") },
  "user/google/link": { POST: limited("google-link") },
  "user/help-panels": { GET: OPEN_READ, PUT: openWrite(ONE_OWN_ROW) },
  "user/init": { GET: OPEN_READ },
  "user/moderation-decisions": { GET: OPEN_READ },
  "user/notification-preferences": {
    GET: OPEN_READ,
    PATCH: openWrite(ONE_OWN_ROW),
  },
  "user/onboarding": {
    GET: OPEN_READ,
    POST: openWrite(ONE_OWN_ROW),
    DELETE: openWrite(ONE_OWN_ROW),
  },
  "user/passkeys": { POST: limited("passkey-account") },
  "user/passkeys/[id]": {
    PATCH: limited("passkey-account"),
    DELETE: openWrite(REMOVING_A_PASSKEY),
  },
  "user/passkeys/options": { POST: limited("passkey-account") },
  "user/password": { PUT: limited("sign-in-client", "second-step-client") },
  "user/printing-pins": { GET: limited("printing-pin") },
  "user/printing-pins/[scryfallId]": {
    PUT: limited("printing-pin"),
    DELETE: limited("printing-pin"),
  },
  "user/printing-preference": {
    GET: OPEN_READ,
    PUT: openWrite(ONE_OWN_ROW),
  },
  "user/profile": {
    GET: OPEN_READ,
    PATCH: limited("profile-change"),
    DELETE: limited("sign-in-client", "second-step-client"),
  },
  "user/reauth": { POST: limited("sign-in-client", "second-step-client") },
  "user/reauth/passkey": { POST: limited("passkey-account") },
  "user/reauth/passkey/options": { POST: limited("passkey-account") },
  "user/recovery-codes": { POST: limited("two-step-account") },
  "user/security": { GET: OPEN_READ },
  "user/sessions/[id]": { DELETE: openWrite(ENDING_A_SESSION) },
  "user/sessions/revoke-others": { POST: openWrite(ENDING_A_SESSION) },
  "user/stats": { GET: limited("player-stats") },
  "user/two-step": {
    POST: limited("two-step-account"),
    DELETE: limited("two-step-account", "sign-in-client", "second-step-client"),
  },
  "user/two-step/confirm": { POST: limited("two-step-account") },
  "user/username": { GET: OPEN_READ, PATCH: limited("username-change") },
  "user/whats-new-seen": { GET: OPEN_READ, POST: openWrite(ONE_OWN_ROW) },
  "users/[username]": { GET: OPEN_READ },
  "v1/collection": { GET: limited("api-key") },
  "v1/decks": { GET: limited("api-key") },
  "v1/decks/[id]": { GET: limited("api-key") },
  "v1/openapi": { GET: OPEN_READ },
  "wishlist-reservations": { GET: limited("gift-marks") },
  "wishlist-reservations/[id]": { PATCH: limited("gift-reservation") },
  "wishlist-share/[token]/reservations": {
    GET: limited("gift-marks"),
    POST: limited("gift-reserve"),
  },
  "wishlist/export": { GET: limited("wanted-list-export") },
  "wishlist/fill": {
    GET: limited("wanted-list-cards"),
    POST: limited("wanted-list-fill"),
  },
  "wishlist/items": {
    GET: limited("wanted-list-cards"),
    POST: limited("wanted-list-cards"),
  },
  "wishlist/items/[id]": {
    PATCH: limited("wanted-list-cards", "wanted-list-edit"),
    DELETE: limited("wanted-list-edit"),
  },
  "wishlist/items/[id]/place": { PUT: limited("wanted-list-edit") },
  "wishlist/settings": {
    GET: limited("gift-link"),
    PUT: limited("gift-link"),
  },
  "wishlist/paste": { POST: limited("wanted-list-paste") },
};
