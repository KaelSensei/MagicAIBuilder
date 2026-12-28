"use client";
/**
 * The two steps of a promotion: the changes the player chooses, then what they do (I-55 5.1, 5.2);
 * or why there is nothing to choose.
 *
 * Deck building (ui), loaded with `PromoteDialog`.
 *
 * @module builder/builds/PromotionSteps
 */
import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { ErrorLine } from "@/components/ui/ErrorLine";
import type { OpenBuild } from "@/lib/deck/builds/build-editor";
import { buildView } from "@/lib/deck/builds/build-view";
import {
  promotionChoices,
  type PromotionChoice,
} from "@/lib/deck/builds/promotion-choices";
import { MoveMainActions } from "./MoveMainDialog";
import { PromotionChoices } from "./PromotionChoices";
import {
  PromotionPreview,
  type PromotionPreviewProps,
} from "./PromotionPreview";
import { useMoveFailureText } from "./use-main-move";

/** Props of {@link PromotionSteps}. */
export interface PromotionStepsProps extends Pick<
  PromotionPreviewProps,
  "lists" | "moving" | "onPreview" | "onConfirm"
> {
  /** The build on screen. */
  readonly build: OpenBuild;
  /** The keys of the choices ticked. */
  readonly chosen: ReadonlySet<string>;
  readonly onChoose: (chosen: ReadonlySet<string>) => void;
  readonly isPreview: boolean;
}

/** The choice, then the preview; a choice gone from the build meanwhile leads back to the first. */
export function PromotionSteps({
  lists,
  build: { build, format },
  ...step
}: PromotionStepsProps) {
  const t = useTranslations("builder.builds");
  const { main, builds } = lists;
  const changes = builds.find(({ id }) => id === build.id)?.changes;
  const choices = useMemo(
    () => (changes ? promotionChoices({ main, changes }) : []),
    [main, changes]
  );
  const made = useMemo(
    () => choices.filter(({ key }) => step.chosen.has(key)),
    [choices, step.chosen]
  );
  if (!changes) {
    return <ErrorLine className="text-sm">{t("move.failure.gone")}</ErrorLine>;
  }
  if (buildView({ main, changes }).held.length > 0) {
    return <p>{t("promote.reviewFirst")}</p>;
  }
  if (choices.length === 0) return <p>{t("promote.noDifference")}</p>;
  return step.isPreview && made.length > 0 ? (
    <PromotionPreview
      {...step}
      lists={lists}
      build={{ ...build, format }}
      made={made}
    />
  ) : (
    <Choosing {...step} name={build.name} choices={choices} made={made} />
  );
}

function Choosing({
  name,
  choices,
  made,
  chosen,
  onChoose,
  isPreview,
  onPreview,
  moving,
}: Pick<
  PromotionStepsProps,
  "chosen" | "onChoose" | "isPreview" | "onPreview" | "moving"
> & {
  readonly name: string;
  readonly choices: readonly PromotionChoice[];
  readonly made: readonly PromotionChoice[];
}) {
  const t = useTranslations("builder.builds.promote");
  const [isAsked, setIsAsked] = useState(false);
  const failure = useMoveFailureText(moving);
  return (
    <>
      <p>{t("explanation", { name })}</p>
      {/* The deck changed under the preview, and the changes chosen are gone. */}
      {isPreview && failure && (
        <ErrorLine className="text-sm">{failure}</ErrorLine>
      )}
      <PromotionChoices
        choices={choices}
        chosen={chosen}
        onChange={(next) => {
          setIsAsked(false);
          onPreview(false);
          onChoose(next);
        }}
      />
      <MoveMainActions>
        {isAsked && (
          <ErrorLine className="basis-full text-right text-sm">
            {t("nothingChosen")}
          </ErrorLine>
        )}
        <Button
          onClick={() => {
            if (made.length > 0) onPreview(true);
            else setIsAsked(true);
          }}
        >
          {t("preview")}
        </Button>
      </MoveMainActions>
    </>
  );
}
