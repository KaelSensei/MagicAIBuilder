"use client";
/**
 * What a promotion does, before the player confirms it: this build keeps its cards, and every other
 * build follows the main build (I-55 5.2).
 *
 * Deck building (ui), loaded with `PromoteDialog`. The preview is made with the function the server
 * stores the move with.
 *
 * @module builder/builds/PromotionPreview
 */
import { useMemo, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { ErrorLine } from "@/components/ui/ErrorLine";
import type { DeckBuildCards } from "@/lib/deck/builds/deck-build-cards";
import { promotion } from "@/lib/deck/builds/main-move";
import type { PromotionChoice } from "@/lib/deck/builds/promotion-choices";
import { MainMovePreview } from "./MainMovePreview";
import { MoveMainConfirm, StepHeading } from "./MoveMainDialog";
import { useMoveFailureText, type MovingMain } from "./use-main-move";
import { useRefusalText } from "./use-refusal-text";

/** Props of {@link PromotionPreview}. */
export interface PromotionPreviewProps {
  /** Every list of the deck as stored now. */
  readonly lists: DeckBuildCards;
  /** The build the changes come from, and the deck's stored format. */
  readonly build: {
    readonly id: string;
    readonly name: string;
    readonly format: string;
  };
  /** The changes chosen; keep the same array between renders. */
  readonly made: readonly PromotionChoice[];
  readonly moving: MovingMain;
  readonly onPreview: (isPreview: boolean) => void;
  readonly onConfirm: (made: readonly PromotionChoice[]) => void;
}

/** Every build before and after the changes chosen, or why the main build cannot take them. */
export function PromotionPreview({
  lists,
  build: { id, name, format },
  made,
  moving,
  onPreview,
  onConfirm,
}: PromotionPreviewProps) {
  const t = useTranslations("builder.builds");
  const refusalText = useRefusalText();
  const result = useMemo(
    () =>
      promotion(
        { ...lists, format },
        id,
        made.flatMap(({ places }) => places)
      ),
    [lists, format, id, made]
  );
  const others = useMemo(
    () => lists.builds.filter((other) => other.id !== id),
    [lists, id]
  );
  const failure = useMoveFailureText(moving);
  let told: ReactNode = null;
  if (result.kind === "refused") {
    told = (
      <ErrorLine className="text-sm">
        {t("promote.refused", { reason: refusalText(result) })}
      </ErrorLine>
    );
  } else if (result.kind === "moved") {
    told = (
      <>
        <p>
          {t("promote.keeps", { name })}
          {others.length === 0 && ` ${t("promote.noOther")}`}
        </p>
        <MainMovePreview
          format={format}
          before={lists.main}
          after={result.move.main}
          builds={others}
        />
      </>
    );
  }
  return (
    <>
      <StepHeading>{t("promote.previewTitle")}</StepHeading>
      {told}
      <MoveMainConfirm
        isBusy={moving.isBusy}
        failure={failure}
        backLabel={t("move.back")}
        onBack={() => onPreview(false)}
        confirmLabel={t("promote.confirm", { count: made.length })}
        onConfirm={result.kind === "moved" ? () => onConfirm(made) : null}
      />
    </>
  );
}
