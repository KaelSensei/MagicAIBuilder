/**
 * The in-memory fakes of the two-step ports, on the sessions and the log of an
 * in-memory session store. Tests only. One fake holds both: turning two-step
 * off also ends the sign-ins that wait for a second step.
 *
 * @module auth/two-step/testing/in-memory-two-step-store
 */
import type { SecurityEventType } from "@/lib/auth/security-log/security-log";
import type { InMemorySessionStore } from "@/lib/auth/session-registry/testing/in-memory-session-store";
import {
  PENDING_ATTEMPTS,
  type PendingHolder,
  type PendingSignIn,
  type PendingStore,
} from "@/lib/auth/two-step/pending-sign-in";
import type {
  Change,
  StoredFactor,
  TwoStepStore,
} from "@/lib/auth/two-step/two-step-store";

interface FactorRow extends StoredFactor {
  readonly lastAcceptedStep: number;
}

interface CodeRow {
  readonly userId: string;
  readonly codeHash: string;
  readonly isUsed: boolean;
}

interface PendingRow extends PendingSignIn {
  readonly attempts: number;
}

/** The fakes, with the calls a test sets them up and reads them with. */
export interface InMemoryTwoStep {
  readonly store: TwoStepStore;
  readonly pending: PendingStore;
  /** Makes an account known to the pending sign-ins. */
  readonly addHolder: (holder: PendingHolder) => void;
  readonly factors: () => ReadonlyMap<string, FactorRow>;
  readonly codes: () => readonly CodeRow[];
  readonly waiting: () => readonly PendingRow[];
}

/** Builds stores without any row. */
export function inMemoryTwoStep({
  store: sessions,
  eventLog,
}: Pick<InMemorySessionStore, "store" | "eventLog">): InMemoryTwoStep {
  const holders = new Map<string, PendingHolder>();
  const factors = new Map<string, FactorRow>();
  const pendings = new Map<string, PendingRow>();
  let codes: readonly CodeRow[] = [];

  const isOn = (userId: string) => factors.get(userId)?.confirmedAt != null;
  const log = (
    userId: string,
    type: SecurityEventType,
    { place, at }: Change
  ) => eventLog.record(userId, { type, method: null, ...place, at });
  const replaceCodes = (userId: string, codeHashes: readonly string[]) => {
    codes = [
      ...codes.filter((code) => code.userId !== userId),
      ...codeHashes.map((codeHash) => ({ userId, codeHash, isUsed: false })),
    ];
  };
  const waitingAt = (tokenHash: string, now: Date) => {
    const row = pendings.get(tokenHash);
    return row && row.expiresAt > now ? row : null;
  };

  return {
    addHolder: (holder) => void holders.set(holder.id, holder),
    factors: () => factors,
    codes: () => codes,
    waiting: () => [...pendings.values()],
    store: {
      factorOf: async (userId) => {
        const row = factors.get(userId);
        if (!row) return null;
        const { secretCiphertext, keyId, confirmedAt } = row;
        return { secretCiphertext, keyId, confirmedAt };
      },
      statusOf: async (userId) => ({
        isOn: isOn(userId),
        recoveryCodesLeft: codes.filter(
          (code) => code.userId === userId && !code.isUsed
        ).length,
      }),
      begin: async (userId, secret) => {
        if (isOn(userId)) return "already-on";
        factors.set(userId, {
          ...secret,
          confirmedAt: null,
          lastAcceptedStep: 0,
        });
        return "begun";
      },
      confirm: async (confirmation) => {
        const { userId, sid, secretCiphertext, step, at } = confirmation;
        const row = factors.get(userId);
        if (row?.secretCiphertext !== secretCiphertext) return null;
        if (row.confirmedAt !== null) return null;
        factors.set(userId, {
          ...row,
          confirmedAt: at,
          lastAcceptedStep: step,
        });
        replaceCodes(userId, confirmation.codeHashes);
        const ended = confirmation.endOtherSessions
          ? await sessions.endOthers({ userId, sid }, at)
          : 0;
        await log(userId, "two-step-on", confirmation);
        return { ended };
      },
      spendStep: async ({ userId, secretCiphertext, step, resealed }) => {
        const row = factors.get(userId);
        if (!isOn(userId) || row?.secretCiphertext !== secretCiphertext) {
          return false;
        }
        if (row.lastAcceptedStep >= step) return false;
        factors.set(userId, { ...row, ...resealed, lastAcceptedStep: step });
        return true;
      },
      spendRecoveryCode: async (userId, codeHash, change) => {
        const found = codes.find(
          (code) =>
            code.userId === userId && code.codeHash === codeHash && !code.isUsed
        );
        if (!found) return false;
        codes = codes.map((code) =>
          code === found ? { ...code, isUsed: true } : code
        );
        await log(userId, "recovery-code-used", change);
        return true;
      },
      renewRecoveryCodes: async (userId, codeHashes, change) => {
        if (!isOn(userId)) return false;
        replaceCodes(userId, codeHashes);
        await log(userId, "recovery-codes-renewed", change);
        return true;
      },
      turnOff: async (request) => {
        const { userId, sid, at } = request;
        if (!isOn(userId)) return null;
        factors.delete(userId);
        replaceCodes(userId, []);
        for (const row of pendings.values()) {
          if (row.userId === userId) pendings.delete(row.tokenHash);
        }
        const ended = request.endOtherSessions
          ? await sessions.endOthers({ userId, sid }, at)
          : 0;
        await log(userId, "two-step-off", request);
        return { ended };
      },
    },
    pending: {
      open: async (pending, now) => {
        for (const row of pendings.values()) {
          if (row.expiresAt <= now) pendings.delete(row.tokenHash);
        }
        pendings.set(pending.tokenHash, { ...pending, attempts: 0 });
      },
      holderOf: async (tokenHash, now) => {
        const row = waitingAt(tokenHash, now);
        if (!row || row.attempts >= PENDING_ATTEMPTS) return null;
        return holders.get(row.userId) ?? null;
      },
      takeAttempt: async (tokenHash, now) => {
        const row = waitingAt(tokenHash, now);
        if (!row || row.attempts >= PENDING_ATTEMPTS) return false;
        pendings.set(tokenHash, { ...row, attempts: row.attempts + 1 });
        return true;
      },
      close: async (tokenHash, now) => {
        const row = waitingAt(tokenHash, now);
        pendings.delete(tokenHash);
        if (!row) return null;
        const { userId, method, leakedHashMark } = row;
        return { userId, method, leakedHashMark };
      },
    },
  };
}
