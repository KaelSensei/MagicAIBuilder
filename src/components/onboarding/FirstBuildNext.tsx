"use client";
/**
 * What comes next in a first deck, on the folded checklist's title: the first thing left to do,
 * with its fact, or that everything is done (I-39 functional requirement 5.1).
 *
 * Identity (`components/onboarding`), in the checklist's own chunk.
 *
 * @module onboarding/FirstBuildNext
 */
import { useTranslations } from "next-intl";
import { useDeckSizeStateLabel } from "@/components/deck/DeckCardCount";
import { nextToDo, type FirstBuildItem } from "@/lib/onboarding/first-build";

/** "Next: 66 cards short", or "Everything is done". */
export function FirstBuildNext({
  items,
}: {
  readonly items: readonly FirstBuildItem[];
}) {
  const t = useTranslations("onboarding.firstBuild.next");
  const next = nextToDo(items);
  if (next === null) return t("allDone");
  if (next.id === "cards") return <CardsNext item={next} />;
  return <NextStep step={t(stepKeyOf(next))} />;
}

/** The step's words in the catalogue, by what is known of the item. */
function stepKeyOf(item: Exclude<FirstBuildItem, { readonly id: "cards" }>) {
  switch (item.id) {
    case "commander":
    case "hand":
      return item.id;
    case "legality":
      if (item.state === "checking") return "checking";
      return item.state === "unchecked" ? "unchecked" : "problems";
    case "saved":
      return item.state === "saving" ? "saving" : "saved";
    default: {
      const unreachable: never = item;
      return unreachable;
    }
  }
}

function CardsNext({
  item,
}: {
  readonly item: Extract<FirstBuildItem, { readonly id: "cards" }>;
}) {
  return (
    <NextStep step={useDeckSizeStateLabel(item.size, item.count, item.rule)} />
  );
}

function NextStep({ step }: { readonly step: string }) {
  const t = useTranslations("onboarding.firstBuild.next");
  const tCommon = useTranslations("common");
  return tCommon("labelValue", { label: t("label"), value: step });
}
