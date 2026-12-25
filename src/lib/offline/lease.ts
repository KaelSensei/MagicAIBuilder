/**
 * Whose saved deck this device holds, and until when (I-19 slice 4).
 *
 * The copy itself lies in Cache Storage. It is read only while a lease in the
 * browser's local storage names it, its account and the end of that account's
 * sign-in. Local storage answers at once and is shared by every tab, so
 * removing the lease withdraws the copy everywhere before the slower deletion
 * of its files has begun, and even if that deletion fails.
 *
 * A download holds a ticket meanwhile. A sign-out removes the ticket with the
 * lease, so a download still running in another tab cannot put its copy in
 * place afterwards.
 *
 * Every access is wrapped: a browser that blocks its storage gives no ticket,
 * so nothing is saved there, and nothing here ever throws.
 *
 * @module offline/lease
 */
import { isRecord } from "@/lib/guards";
import { OFFLINE_LEASE_KEY, OFFLINE_TICKET_KEY } from "./cache-policy";

/** The right to read one saved copy. Dates are milliseconds since 1970. */
export interface OfflineLease {
  readonly copyId: string;
  readonly accountId: string;
  readonly deckId: string;
  /** When the site last confirmed that the account is signed in. */
  readonly confirmedAt: number;
  /** When that sign-in ends unless the site confirms it again. */
  readonly expiresAt: number;
}

/** A download under way. Its id becomes the copy's. */
export interface DownloadTicket {
  readonly id: string;
  readonly accountId: string;
  readonly startedAt: number;
}

/** The part of the Web Storage API the leases use. */
export type LeaseStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

/** The lease and the ticket this browser holds, at most one of each. */
export interface LeaseBook {
  /** The lease of the finished copy, or null. */
  readonly current: () => OfflineLease | null;
  /** The ticket of the download under way, or null. */
  readonly ticket: () => DownloadTicket | null;
  /**
   * Starts a download, in place of any other.
   *
   * @returns false when the browser cannot keep the record; do not download then
   */
  readonly openTicket: (ticket: DownloadTicket) => boolean;
  /** Gives a download up, unless a later one has replaced it. */
  readonly dropTicket: (id: string) => void;
  /**
   * Puts a finished copy in place of the former one, in one step no other tab
   * can interleave.
   *
   * @returns false when its ticket is gone: the account signed out, or another
   *   download replaced this one
   */
  readonly commit: (lease: OfflineLease) => boolean;
  /** Records a later confirmation, if the same copy is still in place. */
  readonly renew: (lease: OfflineLease) => void;
}

function isLease(value: unknown): value is OfflineLease {
  return (
    isRecord(value) &&
    typeof value.copyId === "string" &&
    typeof value.accountId === "string" &&
    typeof value.deckId === "string" &&
    typeof value.confirmedAt === "number" &&
    typeof value.expiresAt === "number"
  );
}

function isTicket(value: unknown): value is DownloadTicket {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.accountId === "string" &&
    typeof value.startedAt === "number"
  );
}

/**
 * The leases kept in a browser storage.
 *
 * @param storage - returns the storage, or null where there is none (on the
 *   server); it may throw, as `window.localStorage` does when blocked
 */
export function createLeaseBook(storage: () => LeaseStorage | null): LeaseBook {
  function read<T>(
    key: string,
    isValid: (value: unknown) => value is T
  ): T | null {
    try {
      const value: unknown = JSON.parse(storage()?.getItem(key) ?? "null");
      return isValid(value) ? value : null;
    } catch {
      return null;
    }
  }

  function write(key: string, value: OfflineLease | DownloadTicket): boolean {
    try {
      const store = storage();
      store?.setItem(key, JSON.stringify(value));
      return store !== null;
    } catch {
      return false;
    }
  }

  const current = () => read(OFFLINE_LEASE_KEY, isLease);
  const ticket = () => read(OFFLINE_TICKET_KEY, isTicket);

  function dropTicket(id: string): void {
    if (ticket()?.id !== id) return;
    try {
      storage()?.removeItem(OFFLINE_TICKET_KEY);
    } catch {
      // Storage blocked since the ticket was read: nothing there is readable.
    }
  }

  return {
    current,
    ticket,
    openTicket: (opened) => write(OFFLINE_TICKET_KEY, opened),
    dropTicket,
    commit: (lease) => {
      if (ticket()?.id !== lease.copyId) return false;
      if (!write(OFFLINE_LEASE_KEY, lease)) return false;
      dropTicket(lease.copyId);
      return true;
    },
    renew: (lease) => {
      if (current()?.copyId === lease.copyId) write(OFFLINE_LEASE_KEY, lease);
    },
  };
}
