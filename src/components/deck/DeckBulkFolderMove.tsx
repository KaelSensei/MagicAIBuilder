"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import type { Deck } from "@/lib/deck/types";
import type { DeckFolderOption } from "./DeckFolderActions";

/** The most decks one move takes (`BulkMoveSchema` in `api/decks/folders/route.ts`). */
const MAX_DECKS_PER_MOVE = 100;

/** The selected ids in lists one move accepts. */
function moveBatches(
  deckIds: readonly string[]
): readonly (readonly string[])[] {
  const count = Math.ceil(deckIds.length / MAX_DECKS_PER_MOVE);
  return Array.from({ length: count }, (_, index) =>
    deckIds.slice(index * MAX_DECKS_PER_MOVE, (index + 1) * MAX_DECKS_PER_MOVE)
  );
}

/** Sends one move; `folderId` null takes the decks out of their folder. */
function moveToFolder(
  deckIds: readonly string[],
  folderId: string | null
): Promise<Response> {
  return fetch("/api/decks/folders", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ deckIds, folderId }),
  });
}

/** Moves the decks, however many, and returns the ones the server refused. */
async function refusedDecks(
  deckIds: readonly string[],
  folderId: string | null
): Promise<readonly string[]> {
  const refused = await Promise.all(
    moveBatches(deckIds).map(async (batch) =>
      (await moveToFolder(batch, folderId)).ok ? [] : batch
    )
  );
  return refused.flat();
}

interface Props {
  readonly decks: readonly Pick<Deck, "id" | "name">[];
  readonly folders: readonly DeckFolderOption[];
  readonly busy: boolean;
  readonly setBusy: (busy: boolean) => void;
  readonly onMoved: () => Promise<void>;
}

/**
 * Selects and moves several owned decks to one private folder. Decks whose
 * move is refused stay selected, so pressing the button again retries them.
 */
export function DeckBulkFolderMove({
  decks,
  folders,
  busy,
  setBusy,
  onMoved,
}: Props) {
  const t = useTranslations("deck.home.folders");
  const [selectedIds, setSelectedIds] = useState<readonly string[]>([]);
  const [targetId, setTargetId] = useState("");

  const move = async () => {
    if (selectedIds.length === 0) return;
    setBusy(true);
    const folderId = targetId || null;
    const refused = await refusedDecks(selectedIds, folderId);
    setSelectedIds(refused);
    if (refused.length < selectedIds.length) await onMoved();
    setBusy(false);
  };

  return (
    <div className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
      <select
        multiple
        aria-label={t("deckLabel")}
        value={[...selectedIds]}
        onChange={(event) =>
          setSelectedIds(
            Array.from(event.target.selectedOptions, (option) => option.value)
          )
        }
        className="min-h-20 rounded border border-[var(--border)] bg-[var(--background)] px-2 py-2 text-xs"
      >
        {decks.map((deck) => (
          <option key={deck.id} value={deck.id}>
            {deck.name}
          </option>
        ))}
      </select>
      <select
        aria-label={t("folderLabel")}
        value={targetId}
        onChange={(event) => setTargetId(event.target.value)}
        className="rounded border border-[var(--border)] bg-[var(--background)] px-2 py-2 text-xs"
      >
        <option value="">{t("unfiled")}</option>
        {folders.map((folder) => (
          <option key={folder.id} value={folder.id}>
            {folder.name}
          </option>
        ))}
      </select>
      <button
        type="button"
        disabled={busy || selectedIds.length === 0}
        onClick={() => void move()}
        className="rounded border border-[var(--accent)] px-3 py-2 text-xs font-semibold text-[var(--accent-text)] disabled:opacity-40"
      >
        {busy ? (
          <Loader2 className="mx-auto h-3.5 w-3.5 animate-spin" />
        ) : (
          t("moveSelected", { count: selectedIds.length })
        )}
      </button>
    </div>
  );
}
