/**
 * Keeps the player's deck edits while the site cannot save them (I-71 slice
 * 11, requirement 6.1): the write waits instead of failing, so its edit stays
 * on screen, and it is sent again until the site answers.
 *
 * Deck building (application), loaded on demand by the builder. Free of React
 * and of the store: `createSavingPause` reads the deck and tells the player
 * through {@link SavingPauseHost}.
 *
 * Never twice: an answer can be lost after the server saved the write, and a
 * second "add this card" would add a second one. So a write that may have been
 * saved is never sent again blindly. The deck is read back first, and its
 * version says which it is (the optimistic lock of #1400): the version the
 * write carried means nothing was saved, so the write goes again with that
 * same version, which the server takes at most once; the next version with the
 * edit in the deck means it was saved. Anything else is a real conflict, which
 * the store settles as it settles any other.
 *
 * Not responsible for: an offline queue. The held edits live in this page only
 * (I-71 non-goals), hence the warning before the page is left.
 *
 * @module deck/saving-pause
 */
import type { ApiDeck } from "@/lib/db/deck-api";
import {
  DeckApiError,
  isStaleDeckRefusal,
  mayHaveBeenSaved,
  type VersionedAnswer,
} from "@/lib/db/deck-api-answer";
import type { DeckWriteTarget } from "./deck-repository-port";
import type {
  DeckEdit,
  DeckWriteKeeper,
  EditSubject,
  WriteDeck,
} from "./deck-write-keeper";
import { DroppedDeckWriteError } from "./deck-write-queue";

/**
 * How long to wait before each new attempt, in ms: a hiccup is over in a
 * second, and a long outage costs the site one small read every 30 s.
 */
export const RETRY_DELAYS_MS = [1_000, 2_000, 5_000, 10_000, 20_000, 30_000];

/**
 * How often the server may fail one write while it still reads the deck. Past
 * that the write itself is the problem, not the site: it is given up, its edit
 * is taken back and the player is told, so that it does not block the others.
 */
export const MOST_FAILURES_BESIDE_A_GOOD_READ = 3;

/** Whether edits are being saved, and which are not yet. */
export type SavingState =
  | { readonly kind: "works" }
  | {
      readonly kind: "paused";
      /** What is not saved yet, each subject once, oldest first. */
      readonly unsaved: readonly EditSubject[];
      /** An attempt is on its way. */
      readonly isTrying: boolean;
    };

/** What the pause needs from the page. */
export interface SavingPauseHost {
  /** Reads the deck as the server holds it; rejects as the deck client does. */
  readonly readDeck: (deckId: string) => Promise<ApiDeck>;
  /** An edit was not taken because saving is paused. */
  readonly onRefused: () => void;
  /** Saving works again and nothing is waiting. `allSaved` is false when an edit was taken back. */
  readonly onRecovered: (allSaved: boolean) => void;
}

/** The keeper, and its state for the page. */
export interface SavingPause {
  readonly keeper: DeckWriteKeeper;
  /** The current state, the same object until it changes. */
  readonly state: () => SavingState;
  /** Calls `onChange` after each change of state; returns the unsubscribe. */
  readonly subscribe: (onChange: () => void) => () => void;
}

/** A write in line, whatever its answer is. */
interface HeldWrite {
  /** The rank of the edit among all the edits made, so that an older value never lands last. */
  readonly order: number;
  /** The deck, and the version the next attempt carries. */
  target: DeckWriteTarget;
  readonly repeatable: boolean;
  /** Whether an attempt went out whose outcome is unknown. */
  mayBeSaved: boolean;
  /** Whether the server already refused a second attempt as stale. */
  wasStale: boolean;
  failuresBesideAGoodRead: number;
  /** Sends the write, and answers its caller when it is saved. */
  readonly send: (target: DeckWriteTarget) => Promise<void>;
  /** Answers the caller from the deck read back; false when the deck does not hold the edit. */
  readonly answerFrom: (deck: ApiDeck) => boolean;
  readonly giveUp: (error: unknown) => void;
}

/** An edit, and its rank among all the edits made. */
interface RankedEdit<Answer> {
  readonly order: number;
  readonly edit: DeckEdit<Answer>;
}

/** Where a held write stands, once the deck was read back. */
type Standing = "saved" | "not-saved" | "conflict";

const WORKS: SavingState = { kind: "works" };

/** Has the browser ask, in its own words, before the page is left. */
function askBeforeLeaving(event: BeforeUnloadEvent): void {
  event.preventDefault();
}

/** Each subject once, in order. */
function distinct(subjects: Iterable<EditSubject>): readonly EditSubject[] {
  const byName = new Map<string, EditSubject>();
  for (const subject of subjects) {
    const key = "card" in subject ? `card:${subject.card}` : subject.part;
    if (!byName.has(key)) byName.set(key, subject);
  }
  return [...byName.values()];
}

/** Tells whether the write landed, from the deck as the server holds it now. */
function standingOf(held: HeldWrite, deck: ApiDeck): Standing {
  if (held.repeatable) return "not-saved";
  const { deckId, expectedVersion } = held.target;
  if (expectedVersion === undefined) {
    // A deck created in this page carries no version until its first write is
    // answered. The one just read makes the next attempt land at most once.
    if (held.answerFrom(deck)) return "saved";
    held.target = { deckId, expectedVersion: deck.version };
    return "not-saved";
  }
  if (deck.version === expectedVersion) return "not-saved";
  // One version on is this write, or another tab's: the edit itself can tell.
  return deck.version === expectedVersion + 1 && held.answerFrom(deck)
    ? "saved"
    : "conflict";
}

/** The line of waiting writes, and when each is sent again. */
class SavingPauseLine implements SavingPause {
  private readonly listeners = new Set<() => void>();
  private readonly line: HeldWrite[] = [];
  /** Every edit sent and not settled, held or not, by its rank. */
  private readonly unsaved = new Map<number, EditSubject>();
  /** The first attempts still running, by rank. */
  private readonly running = new Map<number, Promise<unknown>>();
  private edits = 0;
  private phase: "works" | "paused" | "resuming" = "works";
  private current: SavingState = WORKS;
  private isTrying = false;
  private allSaved = true;
  private delays = 0;
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor(private readonly host: SavingPauseHost) {}

  readonly state = (): SavingState => this.current;

  readonly subscribe = (onChange: () => void): (() => void) => {
    this.listeners.add(onChange);
    return () => {
      this.listeners.delete(onChange);
    };
  };

  readonly keeper: DeckWriteKeeper = {
    keep: (edit, write, enqueue) => this.keep(edit, write, enqueue),
    retry: () => {
      if (this.phase === "works") return false;
      this.tryNow();
      return true;
    },
  };

  private publish(): void {
    this.current =
      this.phase === "works"
        ? WORKS
        : {
            kind: "paused",
            unsaved: distinct(this.unsaved.values()),
            isTrying: this.isTrying,
          };
    for (const listener of this.listeners) listener();
  }

  private readonly tryNow = (): void => {
    void this.drain();
  };

  private tryLater(): void {
    this.timer = setTimeout(this.tryNow, RETRY_DELAYS_MS[this.delays]);
    this.delays = Math.min(this.delays + 1, RETRY_DELAYS_MS.length - 1);
  }

  private readonly finishWhenDone = (): void => {
    if (this.phase !== "resuming" || this.unsaved.size > 0) return;
    this.phase = "works";
    const outcome = this.allSaved;
    this.allSaved = true;
    this.delays = 0;
    window.removeEventListener("online", this.tryNow);
    this.publish();
    this.host.onRecovered(outcome);
  };

  /**
   * Reads the deck back for a write whose outcome is unknown. True when that
   * settled it, false while the deck cannot be read, "not-saved" when the write
   * is to be sent again.
   */
  private async readBack(held: HeldWrite): Promise<boolean | "not-saved"> {
    let deck: ApiDeck;
    try {
      deck = await this.host.readDeck(held.target.deckId);
    } catch (error) {
      if (mayHaveBeenSaved(error)) return false;
      held.giveUp(error);
      return true;
    }
    const standing = standingOf(held, deck);
    if (standing === "not-saved") return standing;
    if (standing === "conflict") {
      held.giveUp(new DeckApiError("heldWrite", 409));
    }
    return true;
  }

  /** Settles the first write in line. Returns false while the site still cannot save. */
  private async settle(held: HeldWrite): Promise<boolean> {
    if (held.mayBeSaved) {
      const settled = await this.readBack(held);
      if (settled !== "not-saved") return settled;
    }
    try {
      await held.send(held.target);
      return true;
    } catch (error) {
      // The first attempt landed between the read and this one: read again, once.
      if (isStaleDeckRefusal(error) && held.mayBeSaved && !held.wasStale) {
        held.wasStale = true;
        return this.settle(held);
      }
      if (mayHaveBeenSaved(error)) {
        held.failuresBesideAGoodRead += held.mayBeSaved ? 1 : 0;
        held.mayBeSaved = true;
        if (held.failuresBesideAGoodRead < MOST_FAILURES_BESIDE_A_GOOD_READ) {
          return false;
        }
      }
      held.giveUp(error);
      return true;
    }
  }

  /** Waits for the attempts older than `order`: were one to fail, its value would land last. */
  private async olderAttempts(order: number): Promise<void> {
    const older = [...this.running].filter(([rank]) => rank < order);
    await Promise.allSettled(older.map(([, attempt]) => attempt));
  }

  private async drain(): Promise<void> {
    if (this.isTrying) return;
    clearTimeout(this.timer);
    this.isTrying = true;
    this.publish();
    for (let [head] = this.line; head; [head] = this.line) {
      await this.olderAttempts(head.order);
      if (this.line[0] !== head) continue;
      if (!(await this.settle(head))) {
        this.phase = "paused";
        this.tryLater();
        break;
      }
      this.line.splice(this.line.indexOf(head), 1);
      this.phase = "resuming";
    }
    this.isTrying = false;
    this.publish();
    setTimeout(this.finishWhenDone);
  }

  private holdInLine(held: HeldWrite): void {
    const next = this.line.findIndex(({ order }) => order > held.order);
    this.line.splice(next < 0 ? this.line.length : next, 0, held);
    if (this.isTrying) return;
    if (this.phase === "works") window.addEventListener("online", this.tryNow);
    const wasPaused = this.phase === "paused";
    this.phase = "paused";
    this.publish();
    if (!wasPaused) this.tryLater();
  }

  private hold<Answer extends VersionedAnswer>(
    { order, edit }: RankedEdit<Answer>,
    write: WriteDeck<Answer>,
    { target, mayBeSaved }: Pick<HeldWrite, "target" | "mayBeSaved">
  ): Promise<Answer> {
    return new Promise((resolve, reject) => {
      this.holdInLine({
        order,
        target,
        mayBeSaved,
        repeatable: edit.repeatable === true,
        wasStale: false,
        failuresBesideAGoodRead: 0,
        send: async (next) => resolve(await write(next)),
        answerFrom: (deck) => {
          const answer = edit.savedIn?.(deck);
          if (answer) resolve({ ...answer, version: deck.version });
          return answer !== undefined;
        },
        giveUp: reject,
      });
    });
  }

  /** The first attempt, or a place in line when others already wait or it fails. */
  private async attempt<Answer extends VersionedAnswer>(
    ranked: RankedEdit<Answer>,
    write: WriteDeck<Answer>,
    target: DeckWriteTarget
  ): Promise<Answer> {
    if (this.line.length > 0) {
      return this.hold(ranked, write, { target, mayBeSaved: false });
    }
    const attempt = write(target);
    this.running.set(ranked.order, attempt);
    try {
      return await attempt;
    } catch (error) {
      if (!mayHaveBeenSaved(error)) throw error;
      return this.hold(ranked, write, { target, mayBeSaved: true });
    } finally {
      this.running.delete(ranked.order);
    }
  }

  private remember(order: number, subject: EditSubject): void {
    if (this.unsaved.size === 0) {
      window.addEventListener("beforeunload", askBeforeLeaving);
    }
    this.unsaved.set(order, subject);
    if (this.phase !== "works") this.publish();
  }

  private forget(order: number): void {
    this.unsaved.delete(order);
    if (this.unsaved.size === 0) {
      window.removeEventListener("beforeunload", askBeforeLeaving);
    }
    if (this.phase === "works") return;
    this.publish();
    // After the callers: a row's next step is only sent once this one has answered.
    setTimeout(this.finishWhenDone);
  }

  private async keep<Answer extends VersionedAnswer>(
    edit: DeckEdit<Answer>,
    write: WriteDeck<Answer>,
    enqueue: (deckId: string, write: WriteDeck<Answer>) => Promise<Answer>
  ): Promise<Answer> {
    if (this.phase === "paused" && edit.whilePaused === "refused") {
      this.host.onRefused();
      throw new DroppedDeckWriteError(edit.deckId);
    }
    this.edits += 1;
    const { edits: order } = this;
    this.remember(order, edit.subject);
    try {
      return await enqueue(edit.deckId, (target) =>
        this.attempt({ order, edit }, write, target)
      );
    } catch (error) {
      if (this.phase !== "works") this.allSaved = false;
      throw error;
    } finally {
      this.forget(order);
    }
  }
}

/**
 * Creates the keeper, with saving taken to work.
 *
 * @param host - the page's side: the deck read, and what the player is told
 */
export function createSavingPause(host: SavingPauseHost): SavingPause {
  return new SavingPauseLine(host);
}
