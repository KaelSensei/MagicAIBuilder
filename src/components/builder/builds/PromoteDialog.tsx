"use client";
/**
 * Giving changes of a build to the main build (I-55 5.1, 5.2): the player chooses them, sees what
 * happens to every build, then confirms, and may take it back.
 *
 * Deck building (ui), loaded on demand by `MoveMainButtons`. The preview is made with the function
 * the server stores the move with, on the lists the request then names.
 *
 * @module builder/builds/PromoteDialog
 */
import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { ErrorLine } from "@/components/ui/ErrorLine";
import {
  promoteBuildChanges,
  undoBuildPromotion,
  type MainMoved,
} from "@/lib/db/deck-build-move-api";
import {
  MoveMainActions,
  MoveMainFrame,
  ReadLists,
  StepHeading,
  type MoveMainDialogProps,
} from "./MoveMainDialog";
import { PromotionSteps } from "./PromotionSteps";
import {
  useMainMove,
  useMoveFailureText,
  type MovingMain,
} from "./use-main-move";

/** The dialog; it starts anew each time it opens. */
export function PromoteDialog({ open, ...props }: MoveMainDialogProps) {
  const t = useTranslations("builder.builds.promote");
  return (
    <MoveMainFrame open={open} title={t("title")} onClose={props.onClose}>
      <Promotion {...props} />
    </MoveMainFrame>
  );
}

function Promotion({
  address,
  build,
  onClose,
}: Omit<MoveMainDialogProps, "open">) {
  const [promoted, setPromoted] = useState<MainMoved | null>(null);
  const [chosen, setChosen] = useState<ReadonlySet<string>>(new Set());
  const [isPreview, setIsPreview] = useState(false);
  const moving = useMainMove(address);
  const ids = { deckId: address.deckId, buildId: build.build.id };

  if (promoted) {
    return (
      <Promoted
        moving={moving}
        onClose={onClose}
        onUndo={(onUndone) => {
          const { snapshotId: undo, listsFingerprint } = promoted;
          if (undo === null) return;
          void moving.send(
            () => undoBuildPromotion(ids, { listsFingerprint, undo }),
            onUndone
          );
        }}
      />
    );
  }
  return (
    <ReadLists deckId={address.deckId} hasUnsaved={build.waiting.length > 0}>
      {(lists) => (
        <PromotionSteps
          lists={lists}
          build={build}
          chosen={chosen}
          onChoose={setChosen}
          isPreview={isPreview}
          onPreview={setIsPreview}
          moving={moving}
          onConfirm={(made) => {
            const { listsFingerprint } = lists;
            const places = made.flatMap((choice) => choice.places);
            void moving.send(
              () => promoteBuildChanges(ids, { listsFingerprint, places }),
              setPromoted
            );
          }}
        />
      )}
    </ReadLists>
  );
}

/** The end: what was done, and one press to take it back. */
function Promoted({
  moving,
  onUndo,
  onClose,
}: {
  readonly moving: MovingMain;
  /** Takes the promotion back, and says when it is. */
  readonly onUndo: (onUndone: () => void) => void;
  readonly onClose: () => void;
}) {
  const t = useTranslations("builder.builds");
  const [isUndone, setIsUndone] = useState(false);
  const { isBusy, failure } = moving;
  const failureText = useMoveFailureText(moving);
  const isTooLate = failure === "mainChanged" || failure === "refused";
  return (
    <>
      <StepHeading key={String(isUndone)}>
        {t(isUndone ? "promote.undone" : "promote.done")}
      </StepHeading>
      <MoveMainActions>
        {failureText && (
          <ErrorLine className="basis-full text-sm">
            {isTooLate ? t("promote.undoTooLate") : failureText}
          </ErrorLine>
        )}
        {!isUndone && !isTooLate && (
          <Button
            variant="secondary"
            aria-disabled={isBusy}
            className="aria-disabled:opacity-50"
            onClick={() => onUndo(() => setIsUndone(true))}
          >
            {t(isBusy ? "move.sending" : "promote.undo")}
          </Button>
        )}
        <Button onClick={onClose}>{t("move.close")}</Button>
      </MoveMainActions>
    </>
  );
}
