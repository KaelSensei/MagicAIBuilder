"use client";
/**
 * The second step of a paste: the cards it would add, those the list holds already and the lines
 * left out. Nothing is written before its button is pressed.
 *
 * Collection context (ui).
 *
 * @module components/collection/wanted/PastePreview
 */
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { ErrorLine } from "@/components/ui/ErrorLine";
import type { GatheredWish } from "@/lib/collection/wanted/gather-wishes";
import type { PastedWish } from "@/lib/collection/wanted/paste-lookup";
import { MAX_WANTED_QUANTITY } from "@/lib/collection/wanted/wanted-item";
import { wishKeyOf } from "@/lib/collection/wanted/wish-key";
import { LeftOutLines } from "./LeftOutLines";
import { StepHeading } from "./StepHeading";
import type { PasteFlow } from "./use-paste-wanted";
import { usePasteWords } from "./use-paste-words";
import { useWantedWords } from "./use-wanted-words";

type Wishes = readonly GatheredWish<PastedWish>[];

/** Each card with what its line asks for. */
function WishLines({
  wishes,
  saysCuts,
}: {
  readonly wishes: Wishes;
  readonly saysCuts: boolean;
}) {
  const t = useTranslations("collection.wanted");
  const words = useWantedWords();
  return (
    <ul className="space-y-2">
      {wishes.map(({ wish, isCut }) => (
        <li key={wishKeyOf(wish)} className="min-w-0 break-words">
          <span className="font-medium text-[var(--text-primary)]">
            {wish.cardName}
          </span>
          <span className="block">
            {[
              t("copies", { count: wish.quantity }),
              words.strictness(wish.strictness, wish),
              t(`finish.${wish.finish}`),
            ].join(" · ")}
          </span>
          {saysCuts && isCut && (
            <span className="block text-[var(--text-primary)]">
              {t("paste.cut", { max: MAX_WANTED_QUANTITY })}
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}

interface PastePreviewProps {
  readonly step: Extract<PasteFlow["step"], { readonly kind: "preview" }>;
  readonly flow: PasteFlow;
}

export function PastePreview({ step, flow }: PastePreviewProps) {
  const t = useTranslations("collection.wanted.paste");
  const words = usePasteWords();
  const { listed, reading } = step;
  const isListed = ({ wish }: Wishes[number]) => listed.has(wishKeyOf(wish));
  const toAdd = reading.wishes.filter((wish) => !isListed(wish));
  const held = reading.wishes.filter(isListed);
  const { busy, problem } = flow;

  return (
    <div className="space-y-5">
      <div className="space-y-1">
        <StepHeading>{t("toAdd", { count: toAdd.length })}</StepHeading>
        {toAdd.length > 0 && <p>{t("notYet")}</p>}
      </div>
      {toAdd.length > 0 && <WishLines wishes={toAdd} saysCuts />}
      {held.length > 0 && (
        <section className="space-y-2">
          <h4 className="font-medium text-[var(--text-primary)]">
            {t("listed", { count: held.length })}
          </h4>
          <p>{t("listedNote")}</p>
          <ul className="space-y-1">
            {held.map(({ wish }) => (
              <li key={wishKeyOf(wish)} className="break-words">
                {wish.cardName}
              </li>
            ))}
          </ul>
        </section>
      )}
      <LeftOutLines lines={reading.leftOut} />
      {problem?.kind === "refused" && (
        <ErrorLine className="text-sm">
          {words.refused(problem.why, "adding")}
        </ErrorLine>
      )}
      <div className="flex flex-wrap justify-end gap-2">
        <Button
          variant="secondary"
          aria-disabled={busy !== null}
          onClick={() => {
            if (busy === null) flow.back();
          }}
        >
          {t("back")}
        </Button>
        {toAdd.length > 0 && (
          <Button aria-disabled={busy !== null} onClick={() => void flow.add()}>
            {busy === null ? t("add", { count: toAdd.length }) : t(busy)}
          </Button>
        )}
      </div>
    </div>
  );
}
