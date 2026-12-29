"use client";
/**
 * The second step of filling the wanted list: every change it would make, each with its box, and what
 * stays as it is. Nothing is written before its button is pressed.
 *
 * Collection context (ui).
 *
 * @module components/collection/wanted/fill/FillPreviewStep
 */
import { useTranslations } from "next-intl";
import { StepHeading } from "@/components/collection/wanted/StepHeading";
import { Button } from "@/components/ui/Button";
import { ErrorLine } from "@/components/ui/ErrorLine";
import {
  lineKeyOf,
  MAX_FILLED_LINES,
  type PlanChoice,
} from "@/lib/collection/wanted/fill/plan-choice";
import type { FillPreview } from "@/lib/collection/wanted/fill/wanted-fill";
import { FillLineItem } from "./FillLineItem";
import type { FillFlow, PreviewStep } from "./use-fill-from-decks";
import { useFillWords } from "./use-fill-words";

const SECTION_TITLE = "font-medium text-[var(--text-primary)]";

interface FillPreviewStepProps {
  readonly step: PreviewStep;
  readonly flow: FillFlow;
}

/** The lines that make one kind of change, or nothing when there is none. */
function ChangeSection({
  kind,
  flow,
  step,
}: FillPreviewStepProps & { readonly kind: PlanChoice["kind"] }) {
  const t = useTranslations("collection.wanted.fill");
  const lines = step.preview.lines.filter(({ choice }) => choice.kind === kind);
  if (lines.length === 0) return null;
  return (
    <section className="space-y-2">
      <h4 className={SECTION_TITLE}>
        {t(`section.${kind}`, { count: lines.length })}
      </h4>
      <p>{t(`note.${kind}`)}</p>
      <ul className="space-y-4">
        {lines.map((line) => {
          const key = lineKeyOf(line.choice);
          return (
            <FillLineItem
              key={key}
              line={line}
              isTicked={step.ticked.has(key)}
              onTick={() => flow.tick(key)}
            />
          );
        })}
      </ul>
    </section>
  );
}

/** What the confirmation leaves alone: the cards on the list, and those that cannot go on it. */
function Untouched({ gone, left, listed }: FillPreview) {
  const t = useTranslations("collection.wanted.fill");
  return (
    <>
      {listed.length > 0 && (
        <section className="space-y-2">
          <h4 className={SECTION_TITLE}>
            {t("listed", { count: listed.length })}
          </h4>
          <p>{t("listedNote")}</p>
          <ul className="space-y-1">
            {listed.map(({ cardName, needed, onList }, nth) => (
              // Two printings of one card may both be here, under one name.
              <li key={`${nth} ${cardName}`} className="break-words">
                {onList < needed
                  ? t("listedFewer", { name: cardName, onList, needed })
                  : cardName}
              </li>
            ))}
          </ul>
        </section>
      )}
      {gone.length > 0 && (
        <section className="space-y-2">
          <h4 className={SECTION_TITLE}>{t("gone", { count: gone.length })}</h4>
          <p>{t("goneNote")}</p>
          <ul className="space-y-1">
            {gone.map((name, nth) => (
              <li key={`${nth} ${name}`} className="break-words">
                {name}
              </li>
            ))}
          </ul>
        </section>
      )}
      {left > 0 && <p>{t("left", { count: left, max: MAX_FILLED_LINES })}</p>}
    </>
  );
}

/** What there is to say when nothing would change; what to do next in each case. */
function nothingWords({
  gone,
  listed,
}: FillPreview): "allListed" | "nothingMissing" | null {
  if (listed.length > 0) return "allListed";
  return gone.length > 0 ? null : "nothingMissing";
}

export function FillPreviewStep({ step, flow }: FillPreviewStepProps) {
  const t = useTranslations("collection.wanted.fill");
  const words = useFillWords();
  const { nth, preview, ticked } = step;
  const { busy, problem } = flow;
  const count = preview.lines.length;
  const nothing = count === 0 ? nothingWords(preview) : null;

  return (
    <div className="space-y-5">
      <div className="space-y-2">
        {/* A preview that replaces another is a new step: its heading takes the focus again. */}
        <StepHeading key={nth}>{t("changes", { count })}</StepHeading>
        {nth > 1 && <ErrorLine className="text-sm">{t("changed")}</ErrorLine>}
        {count > 0 && <p>{t("notYet")}</p>}
        {nothing && <p>{t(nothing)}</p>}
      </div>
      <ChangeSection kind="add" step={step} flow={flow} />
      <ChangeSection kind="recount" step={step} flow={flow} />
      <ChangeSection kind="remove" step={step} flow={flow} />
      <Untouched {...preview} />
      {problem === "noLine" && (
        <ErrorLine className="text-sm">{t("tickOne")}</ErrorLine>
      )}
      {problem !== null && typeof problem === "object" && (
        <ErrorLine className="text-sm">
          {words.refused(problem.why, "saving")}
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
        {count > 0 && (
          <Button
            aria-disabled={busy !== null}
            onClick={() => void flow.save()}
          >
            {busy === null ? t("save", { count: ticked.size }) : t(busy)}
          </Button>
        )}
      </div>
    </div>
  );
}
