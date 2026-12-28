"use client";
// Deck Snapshots / History panel — save named versions of a deck, playtest one
// (I-07, `SavedVersionPlaytestSlot`), and see what changed since the last
// recorded playtest (I-82, `PlaytestChanges`). A restore of a deck with builds first shows what
// happens to them (I-55, `RestorePreview`). A failed
// load or save is told inline where the player is looking; a failed delete or
// restore in a toast. Each reads in the player's language (I-01).
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ComponentType,
} from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import {
  Camera,
  Clock,
  Loader2,
  ChevronDown,
  ChevronUp,
  Plus,
} from "lucide-react";
import { ErrorLine } from "@/components/ui/ErrorLine";
import { SavedVersionPlaytestSlot } from "@/components/playtest/SavedVersionPlaytestSlot";
import { useSnapshotFailureMessage } from "@/hooks/useSnapshotFailureMessage";
import { useToastStore } from "@/hooks/useToast";
import {
  listSnapshots,
  createSnapshot,
  deleteSnapshot,
  restoreSnapshot,
  snapshotListKey,
  type SnapshotMeta,
} from "@/lib/db/snapshot-api";
import type {
  RestorePreviewDialogProps,
  RestoreQuestion,
} from "@/components/builder/builds/RestorePreview";
import { onDemandPart } from "@/lib/async/on-demand-part";
import { countDeckCards } from "@/lib/deck/deck-size";
import type { Deck } from "@/lib/deck/types";
import { OnDemandView } from "./OnDemandView";
import { PlaytestChangesSlot } from "./PlaytestChangesSlot";
import type { SnapshotListView } from "./SnapshotList";

interface SnapshotsPanelProps {
  readonly deckId: string;
  /**
   * The deck as the builder holds it now. Its cards are counted as the title bar counts them
   * (`countDeckCards`), the rule each snapshot's count follows, so an unchanged deck shows no
   * difference.
   */
  readonly currentDeck: Deck;
  /** Called after a successful restore so the builder can reload the deck */
  readonly onRestore?: () => void;
}

/** A restore that waits for the player to see what happens to the deck's builds. */
interface AskedRestore {
  readonly snapshotId: string;
  readonly question: RestoreQuestion;
  readonly Dialog: ComponentType<RestorePreviewDialogProps>;
}

/** The list's code, in a chunk of its own. */
export const snapshotListCode = onDemandPart("SnapshotList", () =>
  import("./SnapshotList").then((module) => module.SnapshotList)
);

/** Reads the list's state once, so the render does not repeat the conditions. */
function listViewOf(
  isLoading: boolean,
  loadError: string | null,
  snapshotCount: number
): SnapshotListView {
  if (isLoading) return "loading";
  if (loadError !== null) return "failed";
  return snapshotCount === 0 ? "empty" : "list";
}

export function SnapshotsPanel({
  deckId,
  currentDeck,
  onRestore,
}: SnapshotsPanelProps) {
  const t = useTranslations("deck");
  const describeFailure = useSnapshotFailureMessage();
  const addToast = useToastStore((s) => s.add);
  const queryClient = useQueryClient();
  const [snapshots, setSnapshots] = useState<SnapshotMeta[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isExpanded, setIsExpanded] = useState(false);

  // Save snapshot popover
  const [showSavePopover, setShowSavePopover] = useState(false);
  const [snapshotName, setSnapshotName] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);

  const [askedRestore, setAskedRestore] = useState<AskedRestore | null>(null);
  const listToggleRef = useRef<HTMLButtonElement>(null);
  const listToggle = useCallback(() => listToggleRef.current, []);

  // The snapshot being playtested; the slot reads its cards itself.
  const [playedId, setPlayedId] = useState<string | null>(null);
  // The last playtest is filed under one of these snapshots: deleting one may
  // delete the list its changes are read from.
  const [deletedCount, setDeletedCount] = useState(0);

  const load = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const data = await listSnapshots(deckId);
      setSnapshots(data);
    } catch (error) {
      setLoadError(describeFailure("load", error));
    } finally {
      setIsLoading(false);
    }
  }, [deckId, describeFailure]);

  // The opening simulation offers the same versions, from a list of its own.
  const refreshOtherLists = () =>
    void queryClient.invalidateQueries({ queryKey: snapshotListKey(deckId) });

  // Load on expand
  useEffect(() => {
    if (isExpanded) void load();
  }, [isExpanded, load]);

  // Focus input when popover opens
  useEffect(() => {
    if (showSavePopover) {
      setTimeout(() => nameInputRef.current?.focus(), 0);
    }
  }, [showSavePopover]);

  const handleSave = async () => {
    const name = snapshotName.trim();
    if (!name) return;
    setIsSaving(true);
    setSaveError(null);
    try {
      await createSnapshot(deckId, name);
      refreshOtherLists();
      setSnapshotName("");
      setShowSavePopover(false);
      if (isExpanded) await load();
    } catch (error) {
      setSaveError(describeFailure("save", error));
    } finally {
      setIsSaving(false);
    }
  };

  // Delete and restore close their confirmation whatever the answer, so their
  // failure goes to a toast, which outlives the row's controls and is announced.
  const handleDelete = async (snapshotId: string) => {
    try {
      await deleteSnapshot(deckId, snapshotId);
      setSnapshots((prev) => prev.filter((s) => s.id !== snapshotId));
      setDeletedCount((count) => count + 1);
      refreshOtherLists();
    } catch (error) {
      addToast("error", describeFailure("delete", error));
    }
  };

  const handleRestore = async (snapshotId: string) => {
    try {
      const { questionBeforeRestore, RestorePreviewDialog: Dialog } =
        await import("@/components/builder/builds/RestorePreview");
      const question = await questionBeforeRestore({ deckId, snapshotId });
      if (question) {
        setAskedRestore({ snapshotId, question, Dialog });
        return;
      }
      await restoreSnapshot(deckId, snapshotId);
      onRestore?.();
    } catch (error) {
      addToast("error", describeFailure("restore", error));
    }
  };

  return (
    <div className="rounded-lg border border-[var(--line)] bg-[var(--surface)] overflow-hidden">
      {/* Header row */}
      <div className="flex items-center gap-2 px-3 py-2">
        <Clock className="w-4 h-4 text-[var(--text-secondary)] shrink-0" />
        <h2 className="text-xs font-semibold text-[var(--text-primary)] flex-1">
          {t("snapshots.title")}
        </h2>

        {/* Save snapshot button / popover trigger */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setShowSavePopover((v) => !v);
              setSaveError(null);
            }}
            title={t("snapshots.saveSnapshot")}
            className="flex items-center gap-1 text-xs px-2 py-1 rounded border border-[var(--line)] hover:border-[var(--border)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-all"
          >
            <Camera className="w-3.5 h-3.5" />
            {t("snapshots.save")}
          </button>

          {showSavePopover && (
            <div className="absolute right-0 top-full mt-1 z-50 w-56 bg-[var(--surface)] border border-[var(--line)] rounded-lg shadow-xl p-3 space-y-2">
              <p className="text-xs font-semibold text-[var(--text-primary)]">
                {t("snapshots.saveSnapshot")}
              </p>
              <input
                ref={nameInputRef}
                value={snapshotName}
                onChange={(e) => setSnapshotName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") void handleSave();
                  if (e.key === "Escape") setShowSavePopover(false);
                }}
                // The caption above names the action, not the field, and a
                // placeholder is no name (WCAG 2.2 SC 1.3.1 and 4.1.2).
                aria-label={t("snapshots.nameLabel")}
                placeholder={t("snapshots.placeholder")}
                maxLength={100}
                className="w-full text-xs bg-[var(--background)] border border-[var(--border)] rounded px-2 py-1.5 text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]"
              />
              {saveError && (
                <ErrorLine className="text-[0.6875rem]">{saveError}</ErrorLine>
              )}
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={!snapshotName.trim() || isSaving}
                  className="flex-1 flex items-center justify-center gap-1 text-xs px-2 py-1.5 rounded bg-[var(--accent)] text-[var(--on-accent)] disabled:opacity-50 hover:opacity-90 transition-opacity"
                >
                  {isSaving ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    <Plus className="w-3 h-3" />
                  )}
                  {t("snapshots.save")}
                </button>
                <button
                  type="button"
                  onClick={() => setShowSavePopover(false)}
                  className="text-xs px-2 py-1.5 rounded border border-[var(--line)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
                >
                  {t("snapshots.cancel")}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Expand/collapse: a disclosure button, so its name stays the same and aria-expanded
            carries the state (WAI-ARIA APG, https://www.w3.org/WAI/ARIA/apg/patterns/disclosure/,
            read 2026-11-12). The list itself is mounted only while open, so no aria-controls. */}
        <button
          ref={listToggleRef}
          type="button"
          aria-expanded={isExpanded}
          aria-label={t("snapshots.toggleList")}
          onClick={() => setIsExpanded((v) => !v)}
          className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
        >
          {isExpanded ? (
            <ChevronUp className="w-4 h-4" />
          ) : (
            <ChevronDown className="w-4 h-4" />
          )}
        </button>
      </div>

      {/* The snapshot list, in a chunk of its own */}
      {isExpanded && (
        <div className="border-t border-[var(--line)] max-h-72 overflow-y-auto">
          <OnDemandView
            code={snapshotListCode}
            view={{
              view: listViewOf(isLoading, loadError, snapshots.length),
              snapshots,
              loadError,
              currentCardCount: countDeckCards(currentDeck),
              onRetry: () => void load(),
              onSave: () => setShowSavePopover(true),
              onDelete: handleDelete,
              onRestore: handleRestore,
              onPlay: setPlayedId,
            }}
          />
        </div>
      )}

      <PlaytestChangesSlot
        deckId={deckId}
        currentDeck={currentDeck}
        savedListsRevision={deletedCount}
      />

      <SavedVersionPlaytestSlot
        deck={currentDeck}
        snapshotId={playedId}
        onClose={() => setPlayedId(null)}
      />

      {askedRestore && (
        <askedRestore.Dialog
          deckId={deckId}
          snapshotId={askedRestore.snapshotId}
          name={
            snapshots.find(({ id }) => id === askedRestore.snapshotId)?.name ??
            ""
          }
          format={currentDeck.format}
          question={askedRestore.question}
          onRestored={() => {
            setAskedRestore(null);
            onRestore?.();
          }}
          onClose={() => setAskedRestore(null)}
          returnFocusFallback={listToggle}
        />
      )}
    </div>
  );
}
