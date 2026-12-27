"use client";
/**
 * The primer editing surface: the Markdown source beside its rendered preview, in a dialog.
 *
 * Context: deck building (ui), opened by `DeckDescriptionEditor`. The builder's details panel is
 * 280 px wide at `lg`, too narrow for two panes, so editing opens in the shared `Modal`: the panes
 * sit side by side from `lg` and stack below it, each at a working height with its own scroll.
 * The save contract is the editor's: leaving it (a press outside, the dialog's form of the old
 * textarea blur), Save and Ctrl/Cmd+Enter save; Escape drops the draft.
 * Not responsible for: saving or the draft state, which the editor owns.
 *
 * @module deck/DeckPrimerEditorDialog
 */
import { useTranslations } from "next-intl";
import {
  useEffect,
  useId,
  useRef,
  type KeyboardEvent,
  type RefObject,
} from "react";
import { ListPlus } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import type { PrimerDeckCard } from "@/lib/community/primer-card-links";
import { DeckPrimerPreview } from "./DeckPrimerPreview";

/** The server's cap on a description: `patchDeckSchema` in `src/lib/validation/deck.ts`. */
const DESCRIPTION_MAX_LENGTH = 2000;

/** One working height for both panes: tall enough for several sections, each scrolling alone. */
const PANE_BODY_CLASS = "h-[30vh] overflow-y-auto lg:h-[60vh]";

/** The draft, the deck's cards and what the editor does with each way out. */
export interface DeckPrimerEditorDialogProps {
  readonly open: boolean;
  readonly draft: string;
  /** The deck's cards, which the preview links `[[Card Name]]` mentions to. */
  readonly cards: readonly PrimerDeckCard[];
  readonly onDraftChange: (draft: string) => void;
  /** Saves the draft and closes the dialog once the save settles. */
  readonly onSave: () => void;
  /** Drops the draft and closes the dialog. */
  readonly onCancel: () => void;
}

/** The labelled source pane; Ctrl+Enter or Cmd+Enter saves. */
function PrimerSourcePane({
  draft,
  textareaRef,
  onDraftChange,
  onSave,
}: Pick<DeckPrimerEditorDialogProps, "draft" | "onDraftChange" | "onSave"> & {
  readonly textareaRef: RefObject<HTMLTextAreaElement | null>;
}) {
  const t = useTranslations("deck");
  const sourceId = useId();

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if ((event.ctrlKey || event.metaKey) && event.key === "Enter") onSave();
  };

  return (
    <div className="flex min-w-0 flex-col gap-1">
      <label
        htmlFor={sourceId}
        className="text-xs font-medium text-[var(--text-secondary)]"
      >
        {t("description.source")}
      </label>
      <textarea
        id={sourceId}
        ref={textareaRef}
        value={draft}
        onChange={(event) => onDraftChange(event.target.value)}
        onKeyDown={handleKeyDown}
        placeholder={t("description.placeholder")}
        maxLength={DESCRIPTION_MAX_LENGTH}
        className={`w-full resize-none rounded-md border border-[var(--border)] bg-[var(--surface)] px-2.5 py-2 font-mono text-xs text-[var(--text-primary)] transition-colors placeholder:text-[var(--text-secondary)]/50 ${PANE_BODY_CLASS}`}
      />
    </div>
  );
}

/**
 * Edits a deck primer with a live preview.
 *
 * Shows the primer template insert while the draft is empty, the character counter and Save.
 */
export function DeckPrimerEditorDialog({
  open,
  draft,
  cards,
  onDraftChange,
  onSave,
  onCancel,
}: DeckPrimerEditorDialogProps) {
  const t = useTranslations("deck");
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // The source takes focus, not the dialog's first button. A task later than
  // the dialog's own initial focus, so the opener is what the dialog recorded
  // to give focus back to.
  useEffect(() => {
    if (!open) return;
    const focusing = setTimeout(() => textareaRef.current?.focus(), 0);
    return () => clearTimeout(focusing);
  }, [open]);

  const insertPrimerTemplate = () => {
    onDraftChange(t("description.primerTemplateContent"));
    textareaRef.current?.focus();
  };

  return (
    // A press outside is how the player leaves the editor, the dialog's form of the old
    // textarea blur, so it saves; Escape drops the draft. Focus is trapped inside, so a
    // press within the dialog never leaves it.
    <Modal
      open={open}
      onClose={onSave}
      onEscape={onCancel}
      title={t("description.edit")}
      maxWidth="max-w-5xl"
      showClose={false}
    >
      <div className="flex flex-col gap-3 px-5 py-4">
        {draft.trim() === "" && (
          <button
            type="button"
            onClick={insertPrimerTemplate}
            className="flex w-fit items-center gap-1.5 rounded-md border border-[var(--line)] px-2.5 py-1.5 text-xs text-[var(--text-secondary)] transition-colors hover:border-[var(--border)] hover:text-[var(--text-primary)]"
          >
            <ListPlus className="h-3.5 w-3.5" />
            {t("description.usePrimerTemplate")}
          </button>
        )}
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          <PrimerSourcePane
            draft={draft}
            textareaRef={textareaRef}
            onDraftChange={onDraftChange}
            onSave={onSave}
          />
          <DeckPrimerPreview
            markdown={draft}
            cards={cards}
            label={t("description.preview")}
            emptyText={t("description.previewEmpty")}
            unresolvedLabel={t("description.unresolvedCards")}
            bodyClassName={PANE_BODY_CLASS}
          />
        </div>
        <p className="text-xs text-[var(--text-secondary)]">
          {t("description.videoHelp")}
        </p>
        <div className="flex items-center justify-between">
          <span className="text-[0.6875rem] text-[var(--text-secondary)]/50">
            {t("description.editorHelp", {
              count: draft.length,
              max: DESCRIPTION_MAX_LENGTH,
            })}
          </span>
          <button
            type="button"
            onClick={onSave}
            className="text-xs px-2 py-0.5 bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--on-accent)] rounded transition-colors"
          >
            {t("description.save")}
          </button>
        </div>
      </div>
    </Modal>
  );
}
