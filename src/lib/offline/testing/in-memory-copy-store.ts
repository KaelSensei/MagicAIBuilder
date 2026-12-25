/**
 * The store of offline copies held in memory, for the use cases' tests
 * (ADR 0005). `copy-store.test.ts` runs the shared contract on it.
 *
 * @module offline/testing/in-memory-copy-store
 */
import type {
  OfflineCopy,
  OfflineCopyDraft,
  OfflineCopyStore,
  OfflineFile,
} from "@/lib/offline/copy-store";

interface HeldCopy {
  copy: OfflineCopy | null;
  readonly pictures: Map<string, Blob>;
  readonly paths: string[];
}

/** Copies by id. `fillAfter` makes the device run out of room. */
export class InMemoryCopyStore implements OfflineCopyStore {
  readonly #held = new Map<string, HeldCopy>();
  #roomLeft = Number.POSITIVE_INFINITY;

  /** Leaves room for this many more files. */
  fillAfter(files: number): void {
    this.#roomLeft = files;
  }

  /** The ids of the copies and drafts held now. */
  ids(): readonly string[] {
    return [...this.#held.keys()];
  }

  /** The addresses of the page's files one copy holds. */
  pathsOf(copyId: string): readonly string[] {
    return this.#held.get(copyId)?.paths ?? [];
  }

  #claimRoom(): void {
    if (this.#roomLeft <= 0) {
      throw new DOMException("Quota exceeded.", "QuotaExceededError");
    }
    this.#roomLeft -= 1;
  }

  async begin(copyId: string): Promise<OfflineCopyDraft> {
    const held: HeldCopy = { copy: null, pictures: new Map(), paths: [] };
    this.#held.set(copyId, held);
    return {
      addFile: async ({ path, response }: OfflineFile) => {
        this.#claimRoom();
        held.paths.push(path);
        return (await response.clone().blob()).size;
      },
      addPicture: async (url, picture) => {
        this.#claimRoom();
        held.pictures.set(url, picture);
        return picture.size;
      },
      finish: async (copy) => {
        this.#claimRoom();
        held.copy = copy;
      },
      discard: async () => {
        this.#held.delete(copyId);
      },
    };
  }

  async read(copyId: string): Promise<OfflineCopy | null> {
    return this.#held.get(copyId)?.copy ?? null;
  }

  async picture(copyId: string, url: string): Promise<Blob | null> {
    return this.#held.get(copyId)?.pictures.get(url) ?? null;
  }

  async keepOnly(copyId: string | null): Promise<void> {
    for (const id of this.ids()) {
      if (id !== copyId) this.#held.delete(id);
    }
  }
}
