/**
 * The builds open in this page, and their edits on the way to the server (I-55 slice 3).
 *
 * Deck building, client application, free of React and of the network: {@link BuildEditorHost}
 * brings both. Each open build keeps its own line of edits under its own address, so an edit
 * reaches the build it was made in, whatever the player opens while it is sent.
 *
 * An edit shows at once and waits in line until the server stored it. A failure keeps it there and
 * says why; it is sent again on the next edit, when the player asks, or when the network returns.
 * Sending twice is safe: an edit names the state of a line, not a step (`build-edits.ts`).
 *
 * When the main build changed meanwhile, nothing is sent until the player has seen it: the build is
 * read again, the waiting edits are put back over it, and those that no longer fit are named.
 *
 * While a change of the build waits for the player's choice, no edit is taken (I-55 4.4), and a
 * choice shows only once the server stored it: it cannot be undone.
 *
 * Not responsible for: an offline queue. The waiting edits live in this page only.
 *
 * @module deck/builds/build-editor
 */
import { createStore, type StoreApi } from "zustand/vanilla";
import type {
  BuildIds,
  DeckBuildAnswer,
  DeckBuildSummary,
} from "@/lib/db/deck-build-api";
import type { BuildEdit, RefusedEdit } from "./build-edit";
import { editTakingBack } from "./build-edit-undo";
import { editBuild } from "./build-edits";
import type { ReviewDecision } from "./build-review";
import type { BuildChangeWithCard } from "./build-rows";
import {
  buildKey,
  failureOf,
  nextToSend,
  openBuildOf,
  putBack,
  reviewOwed,
  shownBuild,
  type BuildAddress,
  type BuildEntry,
  type BuildSavingFailure,
  type OpenBuild,
} from "./open-build";

export { buildKey, shownBuild };
export type { BuildAddress, BuildEntry, BuildSavingFailure, OpenBuild };

/** What the editor needs of the page. */
export interface BuildEditorHost {
  /** Null when there is no build at that address. */
  readonly read: (address: BuildAddress) => Promise<DeckBuildAnswer | null>;
  readonly save: (
    build: BuildIds,
    edits: {
      readonly edits: readonly BuildEdit[];
      readonly mainFingerprint: string;
    }
  ) => Promise<readonly BuildChangeWithCard[]>;
  /** @returns every change of the build once the choices are stored */
  readonly review: (
    build: BuildIds,
    review: {
      readonly decisions: readonly ReviewDecision[];
      readonly mainFingerprint: string;
    }
  ) => Promise<readonly BuildChangeWithCard[]>;
  /** @returns the saved version with the main build of that fingerprint */
  readonly markReviewed: (
    build: BuildIds,
    mainFingerprint: string
  ) => Promise<string>;
  /** Lets the presses that follow each other closely leave in one request. */
  readonly pause: () => Promise<void>;
  /** Edits of the build could not be saved. */
  readonly onFailure: (address: BuildAddress) => void;
}

/** The entries, by {@link buildKey}. */
export type BuildEntries = Readonly<Record<string, BuildEntry>>;

/** The page's builds, and what a player does to them. */
export interface BuildEditor {
  readonly entries: StoreApi<BuildEntries>;
  /** Reads the build, unless edits of it still wait here. */
  readonly open: (address: BuildAddress) => Promise<void>;
  /**
   * Shows what is stored now, after the main build moved from this build (I-55 slice 7). The build
   * stays on screen meanwhile; nothing may wait to be saved.
   */
  readonly refresh: (address: BuildAddress) => Promise<void>;
  /** @returns why nothing changed, or null */
  readonly edit: (address: BuildAddress, edit: BuildEdit) => RefusedEdit | null;
  /** The same for a detail of the last edit that no undo should name, such as its printing. */
  readonly complete: (address: BuildAddress, edit: BuildEdit) => void;
  /** Takes the last edit back. */
  readonly undo: (address: BuildAddress) => RefusedEdit | null;
  /** Sends the waiting edits now. */
  readonly retry: (address: BuildAddress) => void;
  /**
   * Settles changes the main build overtook. Edits that wait stay so until the player asks.
   *
   * @returns why nothing was stored, or null; the build is up to date with the main build then
   */
  readonly review: (
    address: BuildAddress,
    decisions: readonly ReviewDecision[]
  ) => Promise<BuildSavingFailure | null>;
  /** Records that the player reviewed the main build. @returns why it was not, or null */
  readonly markReviewed: (
    address: BuildAddress
  ) => Promise<BuildSavingFailure | null>;
  /** Drops the edits that wait, and shows what is stored. */
  readonly dropWaiting: (address: BuildAddress) => void;
  /** Shows a detail of the build that is stored already. */
  readonly describe: (
    address: BuildAddress,
    details: Partial<
      Pick<DeckBuildSummary, "name" | "targetBracket" | "manualBracket">
    >
  ) => void;
  /** Forgets a build the player deleted. */
  readonly forget: (address: BuildAddress) => void;
}

const NOTHING_DROPPED = { dropped: [], droppedTogether: [] } as const;

class OpenBuilds implements BuildEditor {
  readonly entries = createStore<BuildEntries>(() => ({}));
  private readonly sending = new Set<string>();

  constructor(private readonly host: BuildEditorHost) {}

  private put(address: BuildAddress, entry: BuildEntry): void {
    this.entries.setState({ [buildKey(address)]: entry });
  }

  private buildAt(address: BuildAddress): OpenBuild | null {
    const entry = this.entries.getState()[buildKey(address)];
    return entry?.kind === "open" ? entry.build : null;
  }

  private update(address: BuildAddress, facts: Partial<OpenBuild>): void {
    const build = this.buildAt(address);
    if (build)
      this.put(address, { kind: "open", build: { ...build, ...facts } });
  }

  readonly open = async (address: BuildAddress): Promise<void> => {
    if (this.buildAt(address)?.waiting.length) return;
    const loading: BuildEntry = { kind: "loading" };
    this.put(address, loading);
    const entry = await this.entryRead(address);
    // A later opening has its own answer.
    if (this.entries.getState()[buildKey(address)] === loading) {
      this.put(address, entry);
    }
  };

  readonly refresh = async (address: BuildAddress): Promise<void> => {
    this.put(address, await this.entryRead(address));
  };

  /** What the server holds, or why it cannot be shown. */
  private async entryRead(address: BuildAddress): Promise<BuildEntry> {
    try {
      const answer = await this.host.read(address);
      return answer
        ? { kind: "open", build: openBuildOf(answer) }
        : { kind: "gone" };
    } catch (error) {
      const failure = failureOf(error);
      return failure === "gone"
        ? { kind: "gone" }
        : { kind: "failed", isSignedOut: failure === "signedOut" };
    }
  }

  private apply(
    address: BuildAddress,
    edit: BuildEdit,
    undoAfter: (build: OpenBuild) => readonly BuildEdit[]
  ): RefusedEdit | null {
    const build = this.buildAt(address);
    if (!build) return null;
    const first = reviewOwed(build);
    if (first) return first;
    const result = editBuild(shownBuild(build), [edit]);
    if (result.kind === "refused") {
      return { reason: result.reason, subject: result.subject };
    }
    this.update(address, {
      waiting: [...build.waiting, edit],
      undo: undoAfter(build),
    });
    // The player has not answered yet what to do with the edits made on another main build.
    if (build.failure !== "mainChanged") void this.send(address);
    return null;
  }

  readonly edit = (address: BuildAddress, edit: BuildEdit) =>
    this.apply(address, edit, (build) => {
      const back = editTakingBack(shownBuild(build), edit);
      return back ? [...build.undo, back] : build.undo;
    });

  readonly complete = (address: BuildAddress, edit: BuildEdit): void => {
    this.apply(address, edit, ({ undo }) => undo);
  };

  readonly undo = (address: BuildAddress): RefusedEdit | null => {
    const last = this.buildAt(address)?.undo.at(-1);
    if (!last) return null;
    const refusal = this.apply(address, last, ({ undo }) => undo.slice(0, -1));
    // One that no longer fits would hide those before it; one that has to wait still fits.
    if (refusal && refusal.reason !== "held")
      this.update(address, { undo: [] });
    return refusal;
  };

  readonly retry = (address: BuildAddress): void => {
    const build = this.buildAt(address);
    if (build && !reviewOwed(build)) void this.send(address);
  };

  readonly review: BuildEditor["review"] = (address, decisions) =>
    this.settle(address, async (ids, { mainFingerprint }) => {
      const saved = await this.host.review(ids, { decisions, mainFingerprint });
      const now = this.buildAt(address);
      if (!now) return;
      const { waiting, ...lost } = putBack({ ...now, saved }, now.waiting);
      const dropped = [...now.dropped, ...lost.dropped];
      const droppedTogether = [...now.droppedTogether, ...lost.droppedTogether];
      const isAsked = waiting.length + dropped.length + droppedTogether.length;
      this.update(address, {
        saved,
        waiting,
        dropped,
        droppedTogether,
        failure: isAsked > 0 ? "mainChanged" : null,
      });
    });

  readonly markReviewed: BuildEditor["markReviewed"] = (address) =>
    this.settle(address, async (ids, { mainFingerprint }) => {
      const reviewedSnapshotId = await this.host.markReviewed(
        ids,
        mainFingerprint
      );
      this.update(address, { reviewedSnapshotId });
    });

  /** Sends one step of a review; a build found out of date is read again. */
  private async settle(
    address: BuildAddress,
    send: (ids: BuildIds, build: OpenBuild) => Promise<void>
  ): Promise<BuildSavingFailure | null> {
    const open = this.buildAt(address);
    if (!open) return "gone";
    try {
      await send({ deckId: address.deckId, buildId: open.build.id }, open);
      return null;
    } catch (error) {
      const failure = failureOf(error);
      if (failure === "mainChanged" || failure === "refused") {
        await this.readAgain(address, open.failure);
      }
      return failure;
    }
  }

  readonly dropWaiting = (address: BuildAddress): void => {
    this.update(address, {
      waiting: [],
      undo: [],
      failure: null,
      ...NOTHING_DROPPED,
    });
  };

  readonly describe: BuildEditor["describe"] = (address, details) => {
    const build = this.buildAt(address)?.build;
    if (build) this.update(address, { build: { ...build, ...details } });
  };

  readonly forget = (address: BuildAddress): void => {
    const { [buildKey(address)]: _forgotten, ...others } =
      this.entries.getState();
    this.entries.setState(others, true);
  };

  /** Sends what waits, one request after the other, until nothing does or one fails. */
  private async send(address: BuildAddress): Promise<void> {
    const key = buildKey(address);
    if (this.sending.has(key)) return;
    this.sending.add(key);
    try {
      await this.host.pause();
      let build = this.buildAt(address);
      while (build && build.waiting.length > 0) {
        await this.sendNext(address, build);
        build = this.buildAt(address);
        if (build?.failure) return;
      }
    } finally {
      this.sending.delete(key);
    }
  }

  private async sendNext(
    address: BuildAddress,
    { build, mainFingerprint, waiting }: OpenBuild
  ): Promise<void> {
    const edits = nextToSend(waiting);
    this.update(address, { failure: null, ...NOTHING_DROPPED });
    try {
      const saved = await this.host.save(
        { deckId: address.deckId, buildId: build.id },
        { edits, mainFingerprint }
      );
      const now = this.buildAt(address);
      this.update(address, {
        saved,
        // Edits made meanwhile stay in line; dropped ones are not brought back.
        waiting: now?.waiting.filter((edit) => !edits.includes(edit)) ?? [],
      });
    } catch (error) {
      await this.stop(address, failureOf(error));
    }
  }

  private async stop(
    address: BuildAddress,
    failure: BuildSavingFailure
  ): Promise<void> {
    if (failure === "mainChanged" || failure === "refused") {
      await this.readAgain(address, failure);
    } else this.update(address, { failure });
    if (this.buildAt(address)?.failure) this.host.onFailure(address);
  }

  private async readAgain(
    address: BuildAddress,
    failure: BuildSavingFailure | null
  ): Promise<void> {
    try {
      const answer = await this.host.read(address);
      const waiting = this.buildAt(address)?.waiting ?? [];
      if (!answer) return this.update(address, { failure: "gone" });
      const build = putBack(openBuildOf(answer), waiting);
      this.update(address, { ...build, failure });
    } catch (error) {
      // Without an edit to save, the caller tells the failure itself.
      this.update(address, { failure: failure && failureOf(error) });
    }
  }
}

/** @param host - the page's side: the two requests, and what the player is told */
export const createBuildEditor = (host: BuildEditorHost): BuildEditor =>
  new OpenBuilds(host);
