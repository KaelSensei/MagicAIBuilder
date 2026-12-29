"use client";
/**
 * The field that gives a build another name.
 *
 * Deck building (ui), loaded with `BuildsDialog`.
 *
 * @module builder/builds/RenameBuildForm
 */
import { useEffect, useId, useRef, useState, type SyntheticEvent } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { ErrorLine } from "@/components/ui/ErrorLine";
import { Input } from "@/components/ui/Input";
import { useConfirmedAction } from "@/hooks/useConfirmedAction";
import {
  renameDeckBuild,
  type DeckBuildSummary,
} from "@/lib/db/deck-build-api";
import { MAX_BUILD_NAME_LENGTH } from "@/lib/deck/builds/build-limits";
import { failureKind } from "./request-failure";

/** Props of {@link RenameBuildForm}. */
export interface RenameBuildFormProps {
  readonly deckId: string;
  readonly build: DeckBuildSummary;
  readonly onCancel: () => void;
  readonly onRenamed: (name: string) => void;
}

/** The field, in place of the row it renames; a name not saved stays in it. */
export function RenameBuildForm({
  deckId,
  build,
  onCancel,
  onRenamed,
}: RenameBuildFormProps) {
  const t = useTranslations("builder.builds.dialog");
  const [typed, setTyped] = useState(build.name);
  const name = typed.trim();
  const field = useRef<HTMLInputElement>(null);
  const errorId = useId();
  useEffect(() => field.current?.select(), []);

  const renaming = useConfirmedAction(
    async (): Promise<
      "nameTaken" | "signedOut" | "tooMany" | "renameFailed" | null
    > => {
      try {
        const answer = await renameDeckBuild(deckId, build.id, name);
        return answer === "name-taken" ? "nameTaken" : null;
      } catch (error) {
        const kind = failureKind(error);
        return kind === "other" ? "renameFailed" : kind;
      }
    },
    () => onRenamed(name)
  );

  const submit = (event: SyntheticEvent) => {
    event.preventDefault();
    if (name === build.name) onCancel();
    else if (name !== "" && !renaming.busy) void renaming.confirm();
  };

  return (
    <form onSubmit={submit} className="w-full space-y-2">
      <Input
        ref={field}
        aria-label={t("newName", { name: build.name })}
        aria-describedby={renaming.failure ? errorId : undefined}
        value={typed}
        maxLength={MAX_BUILD_NAME_LENGTH}
        onChange={(event) => setTyped(event.target.value)}
        className="w-full"
      />
      {renaming.failure && (
        <ErrorLine id={errorId}>{t(renaming.failure)}</ErrorLine>
      )}
      <div className="flex flex-wrap gap-2">
        <Button
          type="submit"
          disabled={name === ""}
          aria-disabled={renaming.busy}
        >
          {t("saveName")}
        </Button>
        <Button variant="secondary" onClick={onCancel}>
          {t("cancel")}
        </Button>
      </div>
    </form>
  );
}
