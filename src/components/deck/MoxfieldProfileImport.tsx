"use client";

import { useCallback, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { logger } from "@/lib/logger";
import { isMoxfieldRefusal } from "@/lib/import/moxfield-refusal";
import type {
  MoxfieldUserDeckPage,
  MoxfieldUserDeckSummary,
} from "@/lib/import/moxfield-user";
import { PasteInsteadButton } from "./PasteInsteadButton";
import {
  MoxfieldDeckResults,
  SavedMoxfieldProfiles,
} from "./MoxfieldProfileResults";

const STORAGE_KEY = "magic-ai-builder:moxfield-profiles";
/** Number of Moxfield deck summaries requested per page. */
const MOXFIELD_PAGE_SIZE = 20;
/** Maximum time to wait for a Moxfield profile page before offering retry feedback. */
export const MOXFIELD_PROFILE_TIMEOUT_MS = 15_000;

/**
 * Why a profile page failed to load. A Moxfield refusal is not retryable:
 * asking again only repeats the request Moxfield already turned down.
 */
interface ProfileLoadError {
  readonly message: string;
  readonly retryable: boolean;
}

interface MoxfieldProfileImportProps {
  readonly onDeckSelected: (url: string) => void;
  /** Opens the paste tab, the one way on from a refusal (I-39 requirement 2.2). */
  readonly onPasteInstead?: () => void;
}

function readSavedProfiles(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const parsed: unknown = JSON.parse(
      window.localStorage.getItem(STORAGE_KEY) ?? "[]"
    );
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === "string")
      : [];
  } catch {
    return [];
  }
}

function isDeckPage(value: unknown): value is MoxfieldUserDeckPage {
  if (typeof value !== "object" || value === null) return false;
  const page = Object.entries(value);
  const decks = page.find(([key]) => key === "decks")?.[1];
  const total = page.find(([key]) => key === "total")?.[1];
  const hasMore = page.find(([key]) => key === "hasMore")?.[1];
  return (
    Array.isArray(decks) &&
    typeof total === "number" &&
    typeof hasMore === "boolean"
  );
}

/** Saved Moxfield usernames and a public-deck picker for the URL importer. */
export function MoxfieldProfileImport({
  onDeckSelected,
  onPasteInstead,
}: MoxfieldProfileImportProps) {
  const t = useTranslations("deck");
  const tProfiles = useTranslations("deck.import.moxfieldProfiles");
  const [username, setUsername] = useState("");
  const [activeProfile, setActiveProfile] = useState("");
  const [profiles, setProfiles] = useState<string[]>(readSavedProfiles);
  const [decks, setDecks] = useState<readonly MoxfieldUserDeckSummary[]>([]);
  const [pageNumber, setPageNumber] = useState(1);
  const latestRequestId = useRef(0);
  const lastAttempt = useRef({ profile: "", pageNumber: 1 });
  const [total, setTotal] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [status, setStatus] = useState<"idle" | "loading" | "error">("idle");
  const [error, setError] = useState<ProfileLoadError | null>(null);

  const saveProfile = () => {
    const normalized = username.trim().replace(/^@/, "");
    if (!normalized || profiles.includes(normalized)) return;
    const next = [...profiles, normalized];
    setProfiles(next);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    setUsername(normalized);
  };

  const loadDecks = useCallback(
    async (profile: string, requestedPage: number) => {
      const normalized = profile.trim().replace(/^@/, "");
      if (!normalized) return;
      const requestId = ++latestRequestId.current;
      lastAttempt.current = { profile: normalized, pageNumber: requestedPage };
      setUsername(normalized);
      if (requestedPage === 1) {
        setActiveProfile(normalized);
        setDecks([]);
        setPageNumber(1);
        setTotal(0);
        setHasMore(false);
      }
      setStatus("loading");
      setError(null);
      try {
        const response = await fetch("/api/import/moxfield-user", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: AbortSignal.timeout(MOXFIELD_PROFILE_TIMEOUT_MS),
          body: JSON.stringify({
            username: normalized,
            pageNumber: requestedPage,
          }),
        });
        const data: unknown = await response.json();
        if (requestId !== latestRequestId.current) return;
        if (isMoxfieldRefusal(data)) {
          setStatus("error");
          setError({
            message: t("import.moxfieldRefused", { tab: t("import.tabText") }),
            retryable: false,
          });
          return;
        }
        if (!response.ok || !isDeckPage(data)) {
          setStatus("error");
          setError({ message: tProfiles("loadFailed"), retryable: true });
          return;
        }
        setDecks(data.decks);
        setPageNumber(requestedPage);
        setTotal(data.total);
        setHasMore(data.hasMore);
        setStatus("idle");
      } catch (cause) {
        if (requestId !== latestRequestId.current) return;
        // The thrown text is diagnostic: it goes to the log, never on screen (I-01).
        logger.error("Unexpected error", "MoxfieldProfileImport.load", cause);
        setStatus("error");
        setError({ message: tProfiles("loadFailed"), retryable: true });
      }
    },
    [t, tProfiles]
  );

  const loadFirstPage = useCallback(
    (profile: string) => {
      void loadDecks(profile, 1);
    },
    [loadDecks]
  );

  const removeProfile = useCallback((profileToRemove: string) => {
    setProfiles((currentProfiles) => {
      const nextProfiles = currentProfiles.filter(
        (profile) => profile !== profileToRemove
      );
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(nextProfiles));
      return nextProfiles;
    });
  }, []);

  const firstResult = (pageNumber - 1) * MOXFIELD_PAGE_SIZE + 1;
  const lastResult = firstResult + decks.length - 1;
  const loadPreviousPage = useCallback(() => {
    void loadDecks(activeProfile, pageNumber - 1);
  }, [activeProfile, loadDecks, pageNumber]);
  const loadNextPage = useCallback(() => {
    void loadDecks(activeProfile, pageNumber + 1);
  }, [activeProfile, loadDecks, pageNumber]);
  const retryLastAttempt = useCallback(() => {
    const attempt = lastAttempt.current;
    void loadDecks(attempt.profile, attempt.pageNumber);
  }, [loadDecks]);

  return (
    <section className="flex flex-col gap-3 rounded border border-[var(--line)] p-3">
      <div>
        <h3 className="text-sm font-medium text-[var(--text-primary)]">
          {tProfiles("title")}
        </h3>
        <p className="text-xs text-[var(--text-secondary)]">
          {tProfiles("description")}
        </p>
      </div>
      {/* The name has a line of its own: beside the two buttons it was 26 px wide on a phone. */}
      <div className="flex flex-wrap items-center gap-2">
        <label className="sr-only" htmlFor="moxfield-username">
          {tProfiles("username")}
        </label>
        <input
          id="moxfield-username"
          value={username}
          onChange={(event) => setUsername(event.target.value)}
          placeholder={tProfiles("username")}
          className="w-full rounded border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm text-[var(--text-primary)]"
        />
        <button
          type="button"
          onClick={saveProfile}
          disabled={!username.trim()}
          className="flex-1 rounded border border-[var(--line)] px-3 py-2 text-xs text-[var(--text-secondary)] disabled:opacity-50"
        >
          {tProfiles("saveProfile")}
        </button>
        <button
          type="button"
          onClick={() => loadFirstPage(username)}
          disabled={!username.trim() || status === "loading"}
          className="flex-1 rounded bg-[var(--accent)] px-3 py-2 text-xs text-[var(--on-accent)] disabled:opacity-50"
        >
          {status === "loading" ? tProfiles("loading") : tProfiles("loadDecks")}
        </button>
      </div>
      <SavedMoxfieldProfiles
        profiles={profiles}
        onLoad={loadFirstPage}
        onRemove={removeProfile}
      />
      {error && (
        <div className="flex items-center gap-2 text-xs text-[var(--tone-danger)]">
          <p role="alert">{error.message}</p>
          {error.retryable && (
            <button
              type="button"
              onClick={retryLastAttempt}
              disabled={status === "loading"}
              className="underline disabled:opacity-50"
            >
              {tProfiles("retry")}
            </button>
          )}
        </div>
      )}
      {error?.retryable === false && (
        <PasteInsteadButton onPress={onPasteInstead} />
      )}
      <MoxfieldDeckResults
        decks={decks}
        firstResult={firstResult}
        lastResult={lastResult}
        total={total}
        canLoadPrevious={pageNumber > 1 && status !== "loading"}
        canLoadNext={hasMore && status !== "loading"}
        onPrevious={loadPreviousPage}
        onNext={loadNextPage}
        onDeckSelected={onDeckSelected}
      />
    </section>
  );
}
