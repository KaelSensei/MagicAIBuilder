"use client";
/**
 * The builder's "Saving is paused" notice (I-71 slice 11, requirement 6.1):
 * what is not saved yet, and the button that tries again. While it is mounted,
 * the deck store's writes wait out an outage instead of failing
 * (`lib/deck/saving-pause.ts`).
 *
 * Deck building (ui), loaded on demand by `SavingPauseSlot`. The held edits
 * outlive the notice: a player who goes to another page of the site is told by
 * a toast that they are still waiting, and by another once they are saved.
 *
 * @module builder/SavingPause
 */
import { useEffect, useRef, useSyncExternalStore } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { StatusIcon } from "@/components/ui/StatusIcon";
import { cn } from "@/components/ui/utils";
import { useToastStore, type ToastType } from "@/hooks/useToast";
import { fetchDeck } from "@/lib/db/deck-api";
import {
  installDeckWriteKeeper,
  type EditSubject,
} from "@/lib/deck/deck-write-keeper";
import {
  DECK_NOTICE_TOASTS,
  type DeckNoticeToast,
} from "@/lib/deck/notice-toasts";
import { createSavingPause, type SavingState } from "@/lib/deck/saving-pause";
import { useDeckStore } from "@/lib/deck/store";

/** The most names the notice lists; the rest are counted. */
const MOST_NAMES = 5;

/** Removes the toasts raised with `notice`'s key. */
function dismiss(notice: DeckNoticeToast): void {
  const { toasts, remove } = useToastStore.getState();
  for (const { id, message } of toasts) {
    if (typeof message === "object" && message.key === notice.key) remove(id);
  }
}

/** Raises `notice`, in place of the same one still on screen: ten refused clicks are one message. */
function tell(type: ToastType, notice: DeckNoticeToast): void {
  dismiss(notice);
  useToastStore.getState().add(type, notice);
}

const {
  savingPaused,
  editRefusedPaused,
  savingRecovered,
  savingRecoveredPartly,
} = DECK_NOTICE_TOASTS;

/** One for the page's life, so that edits still waiting are found again on the way back. */
const pause = createSavingPause({
  readDeck: fetchDeck,
  onRefused: () => tell("warning", editRefusedPaused),
  onRecovered: (allSaved) => {
    dismiss(savingPaused);
    dismiss(editRefusedPaused);
    if (allSaved) tell("success", savingRecovered);
    else tell("warning", savingRecoveredPartly);
  },
});

/** Whether the notice is on the page: an edit can start to wait just after the builder was left. */
let isNoticeMounted = false;

pause.subscribe(() => {
  const isSavingPaused = pause.state().kind === "paused";
  if (useDeckStore.getState().isSavingPaused === isSavingPaused) return;
  useDeckStore.setState({ isSavingPaused });
  // A dialog covers the notice, such as the import that was adding cards.
  const isNoticeCovered =
    !isNoticeMounted || document.querySelector('[role="dialog"]') !== null;
  if (isSavingPaused && isNoticeCovered) tell("error", savingPaused);
});

const isPaused = (): boolean => pause.state().kind === "paused";

const WORKS: SavingState = { kind: "works" };

/** Names the edits, and counts the ones past {@link MOST_NAMES}. */
function useUnsavedNames(unsaved: readonly EditSubject[]): string {
  const t = useTranslations("deck.savingPause");
  const format = useFormatter();
  const names = unsaved
    .slice(0, MOST_NAMES)
    .map((subject) =>
      "card" in subject ? subject.card : t(`parts.${subject.part}`)
    );
  const count = unsaved.length - names.length;
  return format.list(count > 0 ? [...names, t("more", { count })] : names);
}

/** What is not saved, and the button that sends it again. */
function Unsaved({
  state,
}: {
  readonly state: Extract<SavingState, { kind: "paused" }>;
}) {
  const t = useTranslations("deck.savingPause");
  const names = useUnsavedNames(state.unsaved);
  return (
    <>
      {state.unsaved.length > 0 && (
        <p className="font-medium [overflow-wrap:anywhere]">
          {t("unsaved", { names })}
        </p>
      )}
      <Button
        variant="secondary"
        size="sm"
        // Not `disabled`, which would drop the focus of the player who pressed it.
        aria-disabled={state.isTrying}
        onClick={() => pause.keeper.retry()}
      >
        {t(state.isTrying ? "retrying" : "retry")}
      </Button>
    </>
  );
}

/**
 * The notice, empty while saving works. Its status region stays mounted and
 * holds the fixed sentences only, so a screen reader hears the pause once and
 * not each change of the list below it.
 */
export function SavingPause() {
  const t = useTranslations("deck.savingPause");
  const state = useSyncExternalStore(pause.subscribe, pause.state, () => WORKS);
  const paused = state.kind === "paused";
  const notice = useRef<HTMLElement>(null);
  const holdsFocus = useRef(false);

  useEffect(() => {
    isNoticeMounted = true;
    installDeckWriteKeeper(pause.keeper);
    dismiss(savingPaused);
    return () => {
      isNoticeMounted = false;
      installDeckWriteKeeper(undefined);
      if (isPaused()) tell("error", savingPaused);
    };
  }, []);

  // The button leaves with the pause: its focus stays here rather than on the page's body.
  useEffect(() => {
    if (!paused && holdsFocus.current) notice.current?.focus();
  }, [paused]);

  return (
    <section
      ref={notice}
      tabIndex={-1}
      onFocus={() => {
        holdsFocus.current = true;
      }}
      onBlur={() => {
        holdsFocus.current = false;
      }}
      className={cn(
        paused
          ? "flex items-start gap-2 border-b border-[var(--tone-warning-border)] bg-[var(--tone-warning-fill)] px-3 py-2 text-sm text-[var(--text-primary)] md:px-6"
          : "sr-only"
      )}
    >
      {paused && <StatusIcon status="warn" className="mt-0.5 h-4 w-4" />}
      <div className="flex min-w-0 flex-1 flex-col items-start gap-1">
        <output className="block">
          {paused && (
            <>
              <strong className="font-semibold">{t("title")}</strong>
              {" · "}
              {t("explanation")}
            </>
          )}
        </output>
        {paused && <Unsaved state={state} />}
      </div>
    </section>
  );
}
