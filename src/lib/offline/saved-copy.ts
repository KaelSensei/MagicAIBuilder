/**
 * The deck saved on this device: opening it, keeping it in step with the
 * session, and deleting it (I-19 slices 3 and 4).
 *
 * Use cases over ports. The offline page opens the copy; every page of the
 * live site follows the session (`OfflineCopyGuard`), so a copy outlives
 * neither the sign-in that saved it nor a change of account.
 * Not responsible for: saving a deck (`save-deck.ts`).
 *
 * @module offline/saved-copy
 */
import {
  offlineAccess,
  type OfflineAccess,
  type SessionAnswer,
  type WithdrawalReason,
} from "./access";
import type { OfflineCopy, OfflineCopyStore } from "./copy-store";
import type { LeaseBook } from "./lease";

/** What the saved copy depends on. */
export interface SavedCopyDeps {
  readonly askSession: () => Promise<SessionAnswer>;
  readonly copies: OfflineCopyStore;
  readonly leases: LeaseBook;
  /** The device's clock, in milliseconds since 1970. */
  readonly now: () => number;
  /** Deletes the lease, the ticket, every copy and the worker. */
  readonly purge: () => Promise<void>;
}

/** What the offline page has to show. */
export type OpenedCopy =
  | {
      readonly kind: "open";
      readonly copy: OfflineCopy;
      /** When the copy closes unless the site confirms the account again. */
      readonly readableUntil: number;
    }
  | { readonly kind: "none" }
  | { readonly kind: "withdrawn"; readonly reason: WithdrawalReason }
  | { readonly kind: "clockBehind" }
  /** A copy was saved, and the browser has cleared it or cannot read it. */
  | { readonly kind: "lost" };

/** The use cases of the saved copy. */
export interface SavedCopy {
  /** Opens the copy if the reader may, and deletes it if it must go. */
  readonly open: () => Promise<OpenedCopy>;
  /** The copy's saved pictures, by their address on the site. */
  readonly pictures: (
    copyId: string,
    urls: Iterable<string>
  ) => Promise<ReadonlyMap<string, Blob>>;
  /**
   * Brings the device in step with a session: renews the copy of the account
   * signed in, deletes any other, and deletes what an abandoned download or a
   * failed deletion left.
   */
  readonly follow: (answer: SessionAnswer) => Promise<void>;
  /** Deletes the copy, on the player's request. */
  readonly remove: () => Promise<void>;
}

/** A download silent for longer than this was abandoned: its tab is closed. */
const ABANDONED_AFTER_MS = 30 * 60 * 1000;

/**
 * Wires the use cases to a device and a site.
 *
 * @param deps - the ports
 */
export function createSavedCopy(deps: SavedCopyDeps): SavedCopy {
  const { askSession, copies, leases, now, purge } = deps;

  /** Decides on the copy, then renews or deletes it accordingly. */
  async function settle(answer: SessionAnswer): Promise<OfflineAccess> {
    const access = offlineAccess(leases.current(), answer, now());
    if (access.kind === "open") leases.renew(access.lease);
    if (access.kind === "withdrawn") await purge();
    return access;
  }

  /** Whether this account has a download under way in some tab. */
  function isDownloading(accountId: string): boolean {
    const ticket = leases.ticket();
    return (
      ticket?.accountId === accountId &&
      now() - ticket.startedAt <= ABANDONED_AFTER_MS
    );
  }

  async function open(): Promise<OpenedCopy> {
    // Without a lease the answer is known: a reader need not wait for the site.
    if (leases.current() === null) return { kind: "none" };
    const access = await settle(await askSession());
    if (access.kind !== "open") return access;
    const { copyId, accountId, expiresAt } = access.lease;
    const copy = await copies.read(copyId).catch(() => null);
    return copy?.accountId === accountId
      ? { kind: "open", copy, readableUntil: expiresAt }
      : { kind: "lost" };
  }

  async function follow(answer: SessionAnswer): Promise<void> {
    if (answer.kind === "unknown") return;
    if (answer.kind === "signedOut") return purge();
    const access = await settle(answer);
    if (access.kind === "withdrawn" || isDownloading(answer.accountId)) return;
    if (access.kind !== "open") return purge();
    const abandoned = leases.ticket();
    if (abandoned) leases.dropTicket(abandoned.id);
    await copies.keepOnly(access.lease.copyId);
  }

  async function pictures(
    copyId: string,
    urls: Iterable<string>
  ): Promise<ReadonlyMap<string, Blob>> {
    const saved = new Map<string, Blob>();
    await Promise.all(
      [...urls].map(async (url) => {
        const picture = await copies.picture(copyId, url).catch(() => null);
        if (picture) saved.set(url, picture);
      })
    );
    return saved;
  }

  return { open, pictures, follow, remove: purge };
}
