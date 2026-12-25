/**
 * Whose copy a device holds, and until when (I-19 slice 4): the record that
 * must agree before the copy is read.
 */
import { afterEach, describe, expect, it } from "vitest";
import {
  blockBrowserStorage,
  fillBrowserStorageQuota,
  restoreBrowserStorage,
} from "@/test/browser-storage";
import { OFFLINE_LEASE_KEY, OFFLINE_TICKET_KEY } from "./cache-policy";
import { createLeaseBook, type OfflineLease } from "./lease";

const LEASE: OfflineLease = {
  copyId: "copy-1",
  accountId: "player-a",
  deckId: "deck-1",
  confirmedAt: 1_000,
  expiresAt: 9_000,
};
const TICKET = { id: "copy-1", accountId: "player-a", startedAt: 500 };

const book = () => createLeaseBook(() => window.localStorage);

afterEach(() => {
  restoreBrowserStorage();
  window.localStorage.clear();
});

describe("a download's ticket", () => {
  it("lets the download it was given to put its copy in place, once", () => {
    const leases = book();

    expect(leases.openTicket(TICKET)).toBe(true);
    expect(leases.ticket()).toEqual(TICKET);
    expect(leases.current()).toBeNull();
    expect(leases.commit(LEASE)).toBe(true);
    expect(leases.current()).toEqual(LEASE);
    expect(leases.ticket()).toBeNull();
    expect(leases.commit(LEASE)).toBe(false);
  });

  it("refuses a download whose account signed out meanwhile, in any tab", () => {
    book().openTicket(TICKET);
    window.localStorage.removeItem(OFFLINE_TICKET_KEY);

    expect(book().commit(LEASE)).toBe(false);
    expect(book().current()).toBeNull();
  });

  it("refuses a download that a later one replaced", () => {
    const leases = book();
    leases.openTicket(TICKET);
    leases.openTicket({ ...TICKET, id: "copy-2" });

    expect(leases.commit(LEASE)).toBe(false);
    expect(leases.commit({ ...LEASE, copyId: "copy-2" })).toBe(true);
  });

  it("is given up by its own download only", () => {
    const leases = book();
    leases.openTicket({ ...TICKET, id: "copy-2" });

    leases.dropTicket("copy-1");
    expect(leases.ticket()?.id).toBe("copy-2");
    leases.dropTicket("copy-2");
    expect(leases.ticket()).toBeNull();
  });
});

describe("a lease", () => {
  it("is renewed while its copy is still the one saved", () => {
    const leases = book();
    leases.openTicket(TICKET);
    leases.commit(LEASE);

    leases.renew({ ...LEASE, confirmedAt: 2_000, expiresAt: 20_000 });
    expect(leases.current()?.expiresAt).toBe(20_000);

    leases.renew({ ...LEASE, copyId: "copy-0", expiresAt: 50_000 });
    expect(leases.current()).toMatchObject({
      copyId: "copy-1",
      expiresAt: 20_000,
    });
  });

  it("is not brought back by a renewal that comes after the sign-out", () => {
    const leases = book();

    leases.renew(LEASE);
    expect(leases.current()).toBeNull();
  });

  it.each([
    ["text that is not JSON", "{"],
    ["a list", "[]"],
    ["null", "null"],
    ["no copy", JSON.stringify({ ...LEASE, copyId: 1 })],
    ["no account", JSON.stringify({ ...LEASE, accountId: null })],
    ["no deck", JSON.stringify({ ...LEASE, deckId: undefined })],
    ["no check date", JSON.stringify({ ...LEASE, confirmedAt: "1000" })],
    ["no end date", JSON.stringify({ ...LEASE, expiresAt: undefined })],
  ])("is absent when the browser holds %s", (_what, stored) => {
    window.localStorage.setItem(OFFLINE_LEASE_KEY, stored);

    expect(book().current()).toBeNull();
  });

  it.each([
    ["no id", { ...TICKET, id: 1 }],
    ["no account", { ...TICKET, accountId: null }],
    ["no start", { ...TICKET, startedAt: "now" }],
  ])("does not read a ticket with %s", (_what, stored) => {
    window.localStorage.setItem(OFFLINE_TICKET_KEY, JSON.stringify(stored));

    expect(book().ticket()).toBeNull();
  });
});

describe("a browser that keeps nothing", () => {
  it("gives no ticket when its storage is blocked, and never throws", () => {
    blockBrowserStorage();
    const leases = book();

    expect(leases.openTicket(TICKET)).toBe(false);
    expect(leases.commit(LEASE)).toBe(false);
    expect(leases.current()).toBeNull();
    expect(() => leases.dropTicket("copy-1")).not.toThrow();
    expect(() => leases.renew(LEASE)).not.toThrow();
  });

  it("gives no ticket when its storage is full, and does not commit", () => {
    fillBrowserStorageQuota({
      [OFFLINE_TICKET_KEY]: JSON.stringify(TICKET),
    });

    expect(book().openTicket({ ...TICKET, id: "copy-2" })).toBe(false);
    expect(book().commit(LEASE)).toBe(false);
  });

  it("answers nothing on the server", () => {
    const leases = createLeaseBook(() => null);

    expect(leases.current()).toBeNull();
    expect(leases.openTicket(TICKET)).toBe(false);
  });
});
