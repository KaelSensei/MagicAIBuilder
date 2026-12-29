/**
 * The in-memory fake of the `PasskeyStore` port, on the sessions and the log of
 * an in-memory session store. Tests only.
 *
 * @module auth/passkeys/testing/in-memory-passkey-store
 */
import {
  MAX_PASSKEYS,
  type OwnPasskey,
  type PasskeyStore,
  type PasskeyToAdd,
} from "@/lib/auth/passkeys/passkey-store";
import { isLastWayIn, type OtherWaysIn } from "@/lib/auth/passkeys/ways-in";
import {
  aSessionAccount,
  type InMemorySessionStore,
} from "@/lib/auth/session-registry/testing/in-memory-session-store";

interface PasskeyRow extends OwnPasskey, Omit<PasskeyToAdd, "place" | "at"> {}

/** The fake, with the calls a test sets it up and reads it with. */
export interface InMemoryPasskeyStore extends PasskeyStore {
  /** Makes an account known, with what opens it besides passkeys. */
  readonly setAccount: (userId: string, others: OtherWaysIn) => void;
  readonly rows: () => readonly PasskeyRow[];
}

/** Builds a store without any account. */
export function inMemoryPasskeyStore({
  store: sessions,
  eventLog,
}: Pick<InMemorySessionStore, "store" | "eventLog">): InMemoryPasskeyStore {
  const accounts = new Map<string, OtherWaysIn>();
  const rows = new Map<string, PasskeyRow>();
  let added = 0;

  const rowsOf = (userId: string) =>
    [...rows.values()].filter((row) => row.userId === userId);
  const own = ({ id, name, backedUp, createdAt, lastUsedAt }: PasskeyRow) => ({
    id,
    name,
    backedUp,
    createdAt,
    lastUsedAt,
  });

  return {
    setAccount: (userId, others) => void accounts.set(userId, others),
    rows: () => [...rows.values()],
    waysIn: async (userId) => {
      const others = accounts.get(userId);
      return others === undefined
        ? null
        : { ...others, passkeys: rowsOf(userId).map(own) };
    },
    credentialsOf: async (userId) =>
      rowsOf(userId).map(({ credentialId, transports }) => ({
        credentialId,
        transports,
      })),
    find: async (credentialId) => {
      const row = [...rows.values()].find(
        (passkey) => passkey.credentialId === credentialId
      );
      if (row === undefined) return null;
      const { id, name, email, image } = aSessionAccount(row.userId);
      return {
        id: row.id,
        credentialId,
        publicKey: row.publicKey,
        transports: row.transports,
        owner: { id, name, email, image },
      };
    },
    add: async ({ place, at, ...passkey }) => {
      const { userId, credentialId } = passkey;
      if (!accounts.has(userId)) return { status: "no-account" };
      if (rowsOf(userId).length >= MAX_PASSKEYS) return { status: "too-many" };
      if ([...rows.values()].some((row) => row.credentialId === credentialId)) {
        return { status: "already-registered" };
      }
      added += 1;
      const row: PasskeyRow = {
        ...passkey,
        id: `passkey-${added}`,
        createdAt: at,
        lastUsedAt: null,
      };
      rows.set(row.id, row);
      await eventLog.record(userId, {
        type: "passkey-added",
        method: null,
        ...place,
        at,
      });
      return { status: "added", passkey: own(row) };
    },
    rename: async (userId, id, name) => {
      const row = rows.get(id);
      if (row?.userId !== userId) return false;
      rows.set(id, { ...row, name });
      return true;
    },
    noteUse: async ({ id, counter, backedUp, at }) => {
      const row = rows.get(id);
      if (row === undefined) return "gone";
      const grows = counter > row.counter;
      if (!grows && (counter !== 0 || row.counter !== 0)) return "backwards";
      rows.set(id, { ...row, counter, backedUp, lastUsedAt: at });
      return "noted";
    },
    remove: async ({ userId, sid, id, endOtherSessions, place, at }) => {
      const others = accounts.get(userId);
      if (others === undefined || rows.get(id)?.userId !== userId) {
        return { status: "not-found" };
      }
      if (isLastWayIn(rowsOf(userId).length, others)) {
        return { status: "last-way-in" };
      }
      rows.delete(id);
      const ended = endOtherSessions
        ? await sessions.endOthers({ userId, sid }, at)
        : 0;
      await eventLog.record(userId, {
        type: "passkey-removed",
        method: null,
        ...place,
        at,
      });
      return { status: "removed", ended };
    },
  };
}
