"use client";
/**
 * The first step of filling the wanted list: which decks count, and the button that checks them.
 *
 * Collection context (ui).
 *
 * @module components/collection/wanted/fill/ChooseDecks
 */
import { useId, type ReactNode, type SyntheticEvent } from "react";
import { useTranslations } from "next-intl";
import { EmptyState } from "@/components/help/EmptyState";
import { StepHeading } from "@/components/collection/wanted/StepHeading";
import { UnreadNotice } from "@/components/collection/wanted/UnreadNotice";
import { Button } from "@/components/ui/Button";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { ErrorLine } from "@/components/ui/ErrorLine";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { cn } from "@/components/ui/utils";
import type { PlanDeck } from "@/lib/collection/wanted/fill/plan-reader";
import { MAX_FILLED_LINES } from "@/lib/collection/wanted/fill/plan-choice";
import type { FillFlow } from "./use-fill-from-decks";
import { useFillWords } from "./use-fill-words";

interface ChooseDecksProps {
  readonly flow: FillFlow;
  readonly onClose: () => void;
}

const CHOICE = cn(
  "flex min-w-0 items-center gap-2 text-sm text-[var(--text-primary)]",
  TOUCH_MIN_HEIGHT
);
const BOX = "h-4 w-4 shrink-0 accent-[var(--accent)]";

/** All the decks or some, and which. */
function DeckChoice({
  decks,
  flow,
}: {
  readonly decks: readonly PlanDeck[];
  readonly flow: FillFlow;
}) {
  const t = useTranslations("collection.wanted.fill");
  const id = useId();
  const option = (isAll: boolean, label: string) => (
    <label className={CHOICE}>
      <input
        type="radio"
        name={id}
        checked={flow.isAll === isAll}
        onChange={() => flow.countAll(isAll)}
        aria-describedby={`${id}-note`}
        className={BOX}
      />
      {label}
    </label>
  );
  return (
    <div className="space-y-3">
      <fieldset className="space-y-1">
        <legend className="font-medium">{t("which")}</legend>
        {option(true, t("all", { count: decks.length }))}
        {option(false, t("some"))}
      </fieldset>
      {!flow.isAll && (
        <fieldset className="rounded-[var(--lumen-radius-lg)] border border-[var(--line)] px-3 py-2">
          <legend className="px-1">{t("pick")}</legend>
          {decks.map((deck) => (
            <label key={deck.id} className={cn(CHOICE, "py-1")}>
              <input
                type="checkbox"
                checked={flow.picked.has(deck.id)}
                onChange={() => flow.pick(deck.id)}
                className={BOX}
              />
              <span className="min-w-0 [overflow-wrap:anywhere]">
                {deck.name}
              </span>
            </label>
          ))}
        </fieldset>
      )}
      <p id={`${id}-note`}>{t(flow.isAll ? "allNote" : "someNote")}</p>
      <p>{t("limit", { max: MAX_FILLED_LINES })}</p>
    </div>
  );
}

export function ChooseDecks({ flow, onClose }: ChooseDecksProps) {
  const t = useTranslations("collection.wanted");
  const tHelp = useTranslations("help");
  const words = useFillWords();
  const { busy, decks, problem } = flow;
  const isReady = decks.kind === "read" && decks.decks.length > 0;

  const content = (): ReactNode => {
    switch (decks.kind) {
      case "loading":
        return <output className="block">{t("fill.loading")}</output>;
      case "unread":
        return <UnreadNotice why={decks.why} onRetry={flow.readDecks} />;
      case "read":
        return isReady ? (
          <DeckChoice decks={decks.decks} flow={flow} />
        ) : (
          <EmptyState
            action={
              <ButtonLink href="/decks" variant="secondary">
                {tHelp("myDecks")}
              </ButtonLink>
            }
            help="cards-you-own"
          >
            {t("fill.noDeck")}
          </EmptyState>
        );
      default: {
        const unhandled: never = decks;
        return unhandled;
      }
    }
  };
  const submit = (event: SyntheticEvent) => {
    event.preventDefault();
    void flow.check();
  };

  return (
    <form noValidate onSubmit={submit} className="space-y-4">
      {flow.step.kind === "decks" && flow.step.isBack && (
        <StepHeading>{t("fill.back")}</StepHeading>
      )}
      <p>{t("fill.intro")}</p>
      {content()}
      {problem === "noDeck" && (
        <ErrorLine className="text-sm">{t("fill.pickOne")}</ErrorLine>
      )}
      {problem !== null && typeof problem === "object" && (
        <ErrorLine className="text-sm">
          {words.refused(problem.why, "checking")}
        </ErrorLine>
      )}
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="ghost" onClick={onClose}>
          {t("form.close")}
        </Button>
        {isReady && (
          // Not `disabled` while it checks: the browser would take the focus off it.
          <Button type="submit" aria-disabled={busy !== null}>
            {t(busy === null ? "fill.check" : `fill.${busy}`)}
          </Button>
        )}
      </div>
    </form>
  );
}
