"use client";
/**
 * A box in the row of a build that the player ticks and unticks, stored at once.
 *
 * Deck building (ui), loaded with `BuildsDialog`; `BuildSeparateMark` and `BuildShownMark` say what
 * it marks.
 *
 * @module builder/builds/BuildMark
 */
import { useId, useState } from "react";
import { useTranslations } from "next-intl";
import { ErrorLine } from "@/components/ui/ErrorLine";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { cn } from "@/components/ui/utils";
import type { ListedBuildSummary } from "@/lib/db/deck-build-api";
import { failureKind } from "./request-failure";

/** What the row gives each of its marks. */
export interface BuildMarkProps {
  readonly deckId: string;
  readonly build: ListedBuildSummary;
  /** The id of the text that says what the mark does, shared by the rows of the list. */
  readonly hintId: string;
  /** Runs once the mark is stored. */
  readonly onMarked: () => void;
}

interface BuildMarkBoxProps extends Pick<
  BuildMarkProps,
  "hintId" | "onMarked"
> {
  readonly label: string;
  /** The label with the build's name, for a reader who hears one box after the other. */
  readonly accessibleName: string;
  /** As stored. */
  readonly isMarked: boolean;
  /** Said when it was not saved, for no reason the player can act on. */
  readonly failureText: string;
  readonly store: (isMarked: boolean) => Promise<void>;
}

/** The box. It shows the player's choice while it is on its way, and what is stored if it fails. */
export function BuildMarkBox({
  label,
  accessibleName,
  isMarked,
  failureText,
  hintId,
  store,
  onMarked,
}: BuildMarkBoxProps) {
  const t = useTranslations("builder.builds.dialog");
  const errorId = useId();
  const [chosen, setChosen] = useState<boolean | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [failure, setFailure] = useState<ReturnType<typeof failureKind> | null>(
    null
  );

  const mark = async (wanted: boolean) => {
    setChosen(wanted);
    setIsBusy(true);
    setFailure(null);
    try {
      await store(wanted);
      onMarked();
    } catch (error) {
      setChosen(null);
      setFailure(failureKind(error));
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <>
      <label
        className={cn(
          "inline-flex items-center gap-2 text-sm",
          TOUCH_MIN_HEIGHT
        )}
      >
        <input
          type="checkbox"
          checked={chosen ?? isMarked}
          onChange={(event) => {
            if (!isBusy) void mark(event.target.checked);
          }}
          // Not `disabled`: the browser would take the focus off it.
          aria-disabled={isBusy}
          aria-label={accessibleName}
          aria-describedby={failure ? `${errorId} ${hintId}` : hintId}
          className="h-4 w-4 shrink-0 accent-[var(--accent)]"
        />
        {label}
      </label>
      {failure && (
        <ErrorLine id={errorId}>
          {failure === "other" ? failureText : t(failure)}
        </ErrorLine>
      )}
    </>
  );
}
