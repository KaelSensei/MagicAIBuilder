/**
 * Where saved copies lie on a device: the port the offline use cases write to
 * and read from, and its adapter over the browser's Cache Storage (I-19).
 *
 * Each copy has a cache of its own (`offlineCopyCacheName`). A draft is
 * readable only once `finish` has written its record, so a download cut short
 * never passes for a copy, and the former copy stays whole beside it.
 * Not responsible for: who may read a copy (`access.ts`, `lease.ts`).
 *
 * @module offline/copy-store
 */
import { isRecord } from "@/lib/guards";
import { isOfflineCacheName, offlineCopyCacheName } from "./cache-policy";
import type { OfflineDeck } from "./offline-deck";

/** The shape of the record below. A copy in any other shape is not read. */
export const OFFLINE_COPY_FORMAT = 1;

/** One saved deck, with what the player is told about it. */
export interface OfflineCopy {
  readonly format: typeof OFFLINE_COPY_FORMAT;
  readonly copyId: string;
  /** The account that saved it, checked against the lease on every read. */
  readonly accountId: string;
  /** Milliseconds since 1970. */
  readonly savedAt: number;
  /** The language of the saved page. */
  readonly locale: string;
  /** What the copy takes on the device: its pictures and the page's files. */
  readonly bytes: number;
  /** Pictures that could not be fetched. */
  readonly missingPictures: number;
  readonly deck: OfflineDeck;
}

/** A file of the page, under the address the page asks for it by. */
export interface OfflineFile {
  readonly path: string;
  readonly response: Response;
}

/**
 * A copy being written. Each write rejects with the browser's
 * `QuotaExceededError` when the device has no room left.
 */
export interface OfflineCopyDraft {
  /** Stores a file of the page; answers its size in bytes. */
  readonly addFile: (file: OfflineFile) => Promise<number>;
  /** Stores a picture under its address on the site; answers its size in bytes. */
  readonly addPicture: (url: string, picture: Blob) => Promise<number>;
  /** Writes the record that makes the draft a copy. */
  readonly finish: (copy: OfflineCopy) => Promise<void>;
  /** Deletes the draft and all it holds. */
  readonly discard: () => Promise<void>;
}

/** The copies on this device. */
export interface OfflineCopyStore {
  readonly begin: (copyId: string) => Promise<OfflineCopyDraft>;
  /** The finished copy, or null when there is none or it cannot be read. */
  readonly read: (copyId: string) => Promise<OfflineCopy | null>;
  /** One of its pictures, or null when it was not saved. */
  readonly picture: (copyId: string, url: string) => Promise<Blob | null>;
  /** Deletes every copy and draft but one; null deletes them all. */
  readonly keepOnly: (copyId: string | null) => Promise<void>;
}

/** The part of the Cache API the adapter uses. */
interface CopyCache {
  readonly put: (key: string, response: Response) => Promise<void>;
}

/** The part of Cache Storage the adapter uses. */
interface CopyCaches {
  readonly open: (name: string) => Promise<CopyCache>;
  readonly match: (
    key: string,
    options: { readonly cacheName: string }
  ) => Promise<Response | undefined>;
  readonly keys: () => Promise<string[]>;
  readonly delete: (name: string) => Promise<boolean>;
}

const RECORD_PATH = "/offline-copy/deck.json";

const picturePath = (url: string) =>
  `/offline-copy/picture?url=${encodeURIComponent(url)}`;

/**
 * Whether a stored record is a copy this build can read. The deck's own fields
 * are not checked one by one: the same format number means the same shape.
 */
function isOfflineCopy(value: unknown): value is OfflineCopy {
  return (
    isRecord(value) &&
    value.format === OFFLINE_COPY_FORMAT &&
    typeof value.accountId === "string" &&
    isRecord(value.deck)
  );
}

/**
 * The copies kept in Cache Storage.
 *
 * @param storage - returns the browser's `caches`; read at each call, because
 *   the server has none
 */
export function createCopyStore(
  storage: () => CopyCaches = () => caches
): OfflineCopyStore {
  const match = (copyId: string, path: string) =>
    storage().match(path, { cacheName: offlineCopyCacheName(copyId) });

  return {
    begin: async (copyId) => {
      const cacheName = offlineCopyCacheName(copyId);
      const cache = await storage().open(cacheName);
      return {
        addFile: async ({ path, response }) => {
          const { size } = await response.clone().blob();
          await cache.put(path, response);
          return size;
        },
        addPicture: async (url, picture) => {
          await cache.put(picturePath(url), new Response(picture));
          return picture.size;
        },
        finish: (copy) => cache.put(RECORD_PATH, Response.json(copy)),
        discard: async () => {
          await storage().delete(cacheName);
        },
      };
    },
    read: async (copyId) => {
      const record: unknown = await (await match(copyId, RECORD_PATH))?.json();
      return isOfflineCopy(record) && record.copyId === copyId ? record : null;
    },
    picture: async (copyId, url) =>
      (await (await match(copyId, picturePath(url)))?.blob()) ?? null,
    keepOnly: async (copyId) => {
      const kept = copyId === null ? null : offlineCopyCacheName(copyId);
      const names = await storage().keys();
      await Promise.all(
        names
          .filter((name) => isOfflineCacheName(name) && name !== kept)
          .map((name) => storage().delete(name))
      );
    },
  };
}
