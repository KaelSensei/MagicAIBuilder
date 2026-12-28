"use client";
/**
 * Making a build the main one (I-55 5.3): what the main build becomes, that no other list moves, and
 * where the old main build goes; or which builds the player has to review first.
 *
 * Deck building (ui), loaded on demand by `MoveMainButtons`. The preview is made with the function
 * the server stores the move with, on the lists the request then names.
 *
 * @module builder/builds/MakeMainDialog
 */
import { useMemo, useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { ErrorLine } from "@/components/ui/ErrorLine";
import { makeDeckBuildMain } from "@/lib/db/deck-build-move-api";
import {
  MAX_BUILDS_PER_DECK,
  MAX_CHANGES_PER_BUILD,
} from "@/lib/deck/builds/build-limits";
import type { DeckBuildCards } from "@/lib/deck/builds/deck-build-cards";
import {
  mainFromBuild,
  type MainFromBuildRefusal,
} from "@/lib/deck/builds/main-move";
import { MainMovePreview } from "./MainMovePreview";
import {
  MoveMainActions,
  MoveMainConfirm,
  MoveMainFrame,
  ReadLists,
  StepHeading,
  type MoveMainDialogProps,
} from "./MoveMainDialog";
import {
  useMainMove,
  useMoveFailureText,
  type MovingMain,
} from "./use-main-move";
import { showBuild } from "./use-shown-build";

/** The dialog; it starts anew each time it opens. */
export function MakeMainDialog({ open, ...props }: MoveMainDialogProps) {
  const t = useTranslations("builder.builds.makeMain");
  return (
    <MoveMainFrame
      open={open}
      title={t("title", { name: props.build.build.name })}
      onClose={props.onClose}
    >
      <MakingMain {...props} />
    </MoveMainFrame>
  );
}

function MakingMain({
  address,
  build: { build, format, waiting },
  onClose,
}: Omit<MoveMainDialogProps, "open">) {
  const t = useTranslations("builder.builds");
  const [isDone, setIsDone] = useState(false);
  const moving = useMainMove(address);
  if (isDone) {
    return (
      <>
        <StepHeading>{t("makeMain.done", { name: build.name })}</StepHeading>
        <MoveMainActions>
          <Button variant="secondary" onClick={onClose}>
            {t("move.close")}
          </Button>
          <Button onClick={() => showBuild(address.deckId, null)}>
            {t("makeMain.toMain")}
          </Button>
        </MoveMainActions>
      </>
    );
  }
  return (
    <ReadLists deckId={address.deckId} hasUnsaved={waiting.length > 0}>
      {(lists) => (
        <Question
          lists={lists}
          buildId={build.id}
          format={format}
          moving={moving}
          onClose={onClose}
          onConfirm={() =>
            void moving.send(
              () =>
                makeDeckBuildMain(
                  { deckId: address.deckId, buildId: build.id },
                  {
                    listsFingerprint: lists.listsFingerprint,
                    previousName: t("makeMain.previousName"),
                  }
                ),
              () => setIsDone(true)
            )
          }
        />
      )}
    </ReadLists>
  );
}

const NO_BUILD_MOVES = [] as const;

function Question({
  lists,
  buildId,
  format,
  moving,
  onClose,
  onConfirm,
}: {
  readonly lists: DeckBuildCards;
  readonly buildId: string;
  readonly format: string;
  readonly moving: MovingMain;
  readonly onClose: () => void;
  readonly onConfirm: () => void;
}) {
  const t = useTranslations("builder.builds");
  const failure = useMoveFailureText(moving);
  const refusalText = useMakeMainRefusal();
  const result = useMemo(
    () => mainFromBuild({ ...lists, format }, buildId),
    [lists, format, buildId]
  );
  if (!lists.builds.some(({ id }) => id === buildId)) {
    return <ErrorLine className="text-sm">{t("move.failure.gone")}</ErrorLine>;
  }
  if (result.kind !== "moved") {
    return (
      <>
        <p>{refusalText(result)}</p>
        <MoveMainActions>
          {failure && (
            <ErrorLine className="basis-full text-sm">{failure}</ErrorLine>
          )}
          <Button onClick={onClose}>{t("move.close")}</Button>
        </MoveMainActions>
      </>
    );
  }
  return (
    <>
      <p>{t("makeMain.explanation")}</p>
      <p>
        {t("makeMain.previous", { previous: t("makeMain.previousName") })}{" "}
        {t("makeMain.brackets")}
      </p>
      <MainMovePreview
        format={format}
        before={lists.main}
        after={result.move.main}
        builds={NO_BUILD_MOVES}
      />
      <MoveMainConfirm
        isBusy={moving.isBusy}
        failure={failure}
        backLabel={t("dialog.cancel")}
        onBack={onClose}
        confirmLabel={t("makeMain.confirm")}
        onConfirm={onConfirm}
      />
    </>
  );
}

/** @returns why the build cannot become the main one, and what to do about it */
function useMakeMainRefusal(): (refusal: MainFromBuildRefusal) => string {
  const t = useTranslations("builder.builds.makeMain");
  const { list } = useFormatter();
  return (refusal) => {
    switch (refusal.kind) {
      case "review-first":
        return t("reviewFirst", { names: list(refusal.builds) });
      case "too-many-changes":
        return t("tooManyChanges", {
          names: list(refusal.builds),
          limit: MAX_CHANGES_PER_BUILD,
        });
      case "too-many-builds":
        return t("tooManyBuilds", { limit: MAX_BUILDS_PER_DECK });
      case "no-change":
        return t("noChange");
      default: {
        const unknown: never = refusal;
        return unknown;
      }
    }
  };
}
