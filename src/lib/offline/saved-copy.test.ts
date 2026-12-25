/**
 * Reading, watching and deleting the saved copy (I-19 slices 3 and 4), on a
 * device held in memory.
 */
import { beforeEach, describe, expect, it } from "vitest";
import { createSavedCopy } from "./saved-copy";
import { NOON, OfflineDevice } from "./testing/offline-device";
import { anOfflineCopy } from "./testing/offline-copy-builder";

const DAY = 24 * 60 * 60 * 1000;
const PICTURE = "https://cards.scryfall.io/grid/front/a/b/ab.webp";

let device: OfflineDevice;

/** Puts `player-a`'s finished copy on the device. */
async function saveCopy(): Promise<void> {
  const draft = await device.copies.begin("copy-1");
  await draft.addPicture(PICTURE, new Blob(["ring"]));
  await draft.finish(anOfflineCopy());
  device.leases.openTicket({
    id: "copy-1",
    accountId: "player-a",
    startedAt: NOON,
  });
  device.leases.commit({
    copyId: "copy-1",
    accountId: "player-a",
    deckId: "deck-1",
    confirmedAt: NOON,
    expiresAt: NOON + 7 * DAY,
  });
  device.isWorkerRunning = true;
}

const open = () => createSavedCopy(device.savedCopyDeps()).open();
const watch = () =>
  createSavedCopy(device.savedCopyDeps()).follow(device.session);

/** Nothing of the copy is left on the device. */
function expectPurged(): void {
  expect(device.copies.ids()).toEqual([]);
  expect(device.leases.current()).toBeNull();
  expect(device.isWorkerRunning).toBe(false);
}

beforeEach(() => {
  window.localStorage.clear();
  device = new OfflineDevice();
});

describe("opening the saved copy", () => {
  it("opens it to its account with no connection, and says until when", async () => {
    await saveCopy();
    device.session = { kind: "unknown" };

    expect(await open()).toEqual({
      kind: "open",
      copy: anOfflineCopy(),
      readableUntil: NOON + 7 * DAY,
    });
  });

  it("renews its end date when the site confirms the account", async () => {
    await saveCopy();
    device.time = NOON + DAY;
    device.session = OfflineDevice.signedIn("player-a", NOON + 8 * DAY);

    expect(await open()).toMatchObject({
      kind: "open",
      readableUntil: NOON + 8 * DAY,
    });
    expect(device.leases.current()).toMatchObject({
      confirmedAt: NOON + DAY,
      expiresAt: NOON + 8 * DAY,
    });
  });

  it("never shows it to another account, and deletes it", async () => {
    await saveCopy();
    device.session = OfflineDevice.signedIn("player-b");

    expect(await open()).toEqual({
      kind: "withdrawn",
      reason: "otherAccount",
    });
    expectPurged();
  });

  it("never shows it once the sign-in has ended, even with no connection, and deletes it", async () => {
    await saveCopy();
    device.time = NOON + 7 * DAY;
    device.session = { kind: "unknown" };

    expect(await open()).toEqual({ kind: "withdrawn", reason: "expired" });
    expectPurged();
  });

  it("keeps it shut while the clock is behind, and keeps it on the device", async () => {
    await saveCopy();
    device.time = NOON - DAY;
    device.session = { kind: "unknown" };

    expect(await open()).toEqual({ kind: "clockBehind" });
    expect(device.copies.ids()).toEqual(["copy-1"]);
  });

  it("says so when no deck is saved", async () => {
    expect(await open()).toEqual({ kind: "none" });
  });

  it("says so when the browser has cleared the copy", async () => {
    await saveCopy();
    await device.copies.keepOnly(null);

    expect(await open()).toEqual({ kind: "lost" });
  });

  it("refuses a copy whose own record names another account than the lease", async () => {
    await saveCopy();
    const draft = await device.copies.begin("copy-1");
    await draft.finish(anOfflineCopy({ accountId: "player-b" }));

    expect(await open()).toEqual({ kind: "lost" });
  });

  it("gives the copy's pictures, without those that were not saved", async () => {
    await saveCopy();
    const pictures = await createSavedCopy(device.savedCopyDeps()).pictures(
      "copy-1",
      [PICTURE, "https://cards.scryfall.io/missing.webp"]
    );

    expect([...pictures.keys()]).toEqual([PICTURE]);
    expect(pictures.get(PICTURE)?.size).toBe("ring".length);
  });
});

describe("following the session on every page", () => {
  it("renews the copy of the account signed in, and deletes leftovers beside it", async () => {
    await saveCopy();
    await device.copies.begin("half-downloaded");
    device.time = NOON + DAY;
    device.session = OfflineDevice.signedIn("player-a", NOON + 8 * DAY);

    await watch();

    expect(device.leases.current()?.expiresAt).toBe(NOON + 8 * DAY);
    expect(device.copies.ids()).toEqual(["copy-1"]);
    expect(device.isWorkerRunning).toBe(true);
  });

  it.each([
    ["nobody is signed in", { kind: "signedOut" } as const],
    ["another account is", OfflineDevice.signedIn("player-b")],
  ])("deletes the copy when %s", async (_when, session) => {
    await saveCopy();
    device.session = session;

    await watch();

    expectPurged();
  });

  it("keeps the copy when the site says nothing about the session", async () => {
    await saveCopy();
    device.session = { kind: "unknown" };

    await watch();

    expect(device.copies.ids()).toEqual(["copy-1"]);
  });

  it("leaves alone a download running in another tab", async () => {
    device.leases.openTicket({
      id: "copy-2",
      accountId: "player-a",
      startedAt: NOON,
    });
    await device.copies.begin("copy-2");
    device.time = NOON + DAY / 48;

    await watch();

    expect(device.copies.ids()).toEqual(["copy-2"]);
    expect(device.leases.ticket()?.id).toBe("copy-2");
  });

  it.each([
    ["another account started", "player-b", NOON],
    [
      "was abandoned more than half an hour ago",
      "player-a",
      NOON - DAY / 48 - 1,
    ],
  ])("deletes a download that %s", async (_what, accountId, startedAt) => {
    device.leases.openTicket({ id: "copy-2", accountId, startedAt });
    await device.copies.begin("copy-2");

    await watch();

    expectPurged();
    expect(device.leases.ticket()).toBeNull();
  });

  it("drops only the abandoned download when a finished copy stands beside it", async () => {
    await saveCopy();
    device.leases.openTicket({
      id: "copy-2",
      accountId: "player-a",
      startedAt: NOON - DAY,
    });
    await device.copies.begin("copy-2");

    await watch();

    expect(device.copies.ids()).toEqual(["copy-1"]);
    expect(device.leases.ticket()).toBeNull();
    expect(device.leases.current()?.copyId).toBe("copy-1");
  });

  it("deletes what a failed deletion left behind", async () => {
    await device.copies.begin("orphan");

    await watch();

    expectPurged();
  });
});

it("deletes the copy when the player asks", async () => {
  await saveCopy();

  await createSavedCopy(device.savedCopyDeps()).remove();

  expectPurged();
});
