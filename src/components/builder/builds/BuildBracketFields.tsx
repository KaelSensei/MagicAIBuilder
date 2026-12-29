"use client";
/**
 * The target bracket of a build, and the bracket the player gives it by hand (I-55 1.6, 6.2).
 *
 * Deck building (ui), loaded with `BuildScreen`. Both are the build's own: the main build keeps
 * its. A choice shows at once; when it could not be stored, the field goes back and says so.
 *
 * @module builder/builds/BuildBracketFields
 */
import { useId } from "react";
import { useMutation } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { ErrorLine } from "@/components/ui/ErrorLine";
import { fieldShellClassName } from "@/components/ui/Input";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { cn } from "@/components/ui/utils";
import {
  BRACKET_LEVELS,
  parseBracketLevel,
  type BracketLevel,
} from "@/lib/constants/brackets";
import {
  setDeckBuildBrackets,
  type BuildBrackets,
  type DeckBuildSummary,
} from "@/lib/db/deck-build-api";
import type { BuildAddress } from "@/lib/deck/builds/build-editor";
import { pageBuilds } from "./builds-on-page";
import { failureKind } from "./request-failure";

interface BuildBracketFieldsProps {
  readonly address: BuildAddress;
  readonly build: DeckBuildSummary;
}

/** The two fields. */
export function BuildBracketFields(props: BuildBracketFieldsProps) {
  const t = useTranslations("builder");
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <BracketField
        {...props}
        field="targetBracket"
        label={t("details.targetBracket")}
        none={t("builds.figures.noTarget")}
      />
      <BracketField
        {...props}
        field="manualBracket"
        label={t("builds.figures.manual")}
        none={t("builds.figures.noManual")}
      />
    </div>
  );
}

function BracketField({
  address,
  build,
  field,
  label,
  none,
}: BuildBracketFieldsProps & {
  readonly field: keyof BuildBrackets;
  readonly label: string;
  /** The choice of no bracket. */
  readonly none: string;
}) {
  const t = useTranslations("builder");
  const tName = useTranslations("deck.bracket.name");
  const id = useId();
  const save = useMutation({
    // One after the other: the last choice is the one that stays.
    scope: { id: `build-brackets-${build.id}` },
    mutationFn: (level: BracketLevel | null) =>
      setDeckBuildBrackets(
        { deckId: address.deckId, buildId: build.id },
        { [field]: level }
      ),
    onSuccess: (_answer, level) =>
      pageBuilds.describe(address, { [field]: level }),
  });
  const shown = save.isPending ? save.variables : build[field];
  const failure = failureKind(save.error);

  return (
    <div className="min-w-0 space-y-1">
      <label
        htmlFor={id}
        className="block text-xs font-medium text-[var(--text-secondary)]"
      >
        {label}
      </label>
      <select
        id={id}
        value={shown ?? ""}
        onChange={(event) =>
          save.mutate(parseBracketLevel(Number(event.target.value)))
        }
        className={cn(
          fieldShellClassName,
          TOUCH_MIN_HEIGHT,
          "w-full min-w-0 px-2 py-1.5"
        )}
      >
        <option value="">{none}</option>
        {BRACKET_LEVELS.map((level) => (
          <option key={level} value={level}>
            {t("details.targetBracketOption", {
              level,
              name: tName(`${level}`),
            })}
          </option>
        ))}
      </select>
      {save.isError && (
        <ErrorLine>
          {failure === "other"
            ? t("builds.figures.saveFailed")
            : t(`builds.dialog.${failure}`)}
        </ErrorLine>
      )}
    </div>
  );
}
