"use client";
/**
 * The box that marks a build as assembled separately: its copies then add to the deck's (I-55 8.2).
 *
 * Deck building (ui), loaded with `BuildsDialog`.
 *
 * @module builder/builds/BuildSeparateMark
 */
import { useId, useState } from "react";
import { useTranslations } from "next-intl";
import { ErrorLine } from "@/components/ui/ErrorLine";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { cn } from "@/components/ui/utils";
import {
  markDeckBuildSeparate,
  type ListedBuildSummary,
} from "@/lib/db/deck-build-api";
import { failureKind } from "./request-failure";

/** Props of {@link BuildSeparateMark}. */
export interface BuildSeparateMarkProps {
  readonly deckId: string;
  readonly build: ListedBuildSummary;
  /** The id of the text that says what the mark does, shared by the rows of the list. */
  readonly hintId: string;
  /** Runs once the mark is stored. */
  readonly onMarked: () => void;
}

/** The box. It shows the player's choice while it is on its way, and what is stored if it fails. */
export function BuildSeparateMark({
  deckId,
  build: { id: buildId, name, assembledSeparately },
  hintId,
  onMarked,
}: BuildSeparateMarkProps) {
  const t = useTranslations("builder.builds.dialog");
  const errorId = useId();
  const [chosen, setChosen] = useState<boolean | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [failure, setFailure] = useState<
    "signedOut" | "tooMany" | "assembledFailed" | null
  >(null);

  const mark = async (isSeparate: boolean) => {
    setChosen(isSeparate);
    setIsBusy(true);
    setFailure(null);
    try {
      await markDeckBuildSeparate({ deckId, buildId }, isSeparate);
      onMarked();
    } catch (error) {
      const kind = failureKind(error);
      setChosen(null);
      setFailure(kind === "other" ? "assembledFailed" : kind);
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <div className="w-full">
      <label
        className={cn(
          "inline-flex items-center gap-2 text-sm",
          TOUCH_MIN_HEIGHT
        )}
      >
        <input
          type="checkbox"
          checked={chosen ?? assembledSeparately}
          onChange={(event) => {
            if (!isBusy) void mark(event.target.checked);
          }}
          // Not `disabled`: the browser would take the focus off it.
          aria-disabled={isBusy}
          aria-label={t("assembledNamed", { name })}
          aria-describedby={failure ? `${errorId} ${hintId}` : hintId}
          className="h-4 w-4 shrink-0 accent-[var(--accent)]"
        />
        {t("assembled")}
      </label>
      {failure && <ErrorLine id={errorId}>{t(failure)}</ErrorLine>}
    </div>
  );
}
