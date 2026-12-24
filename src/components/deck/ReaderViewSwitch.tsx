"use client";
/**
 * The switch between the views of a deck someone else built: list, whole cards,
 * stacks and text (I-37 requirement 2.8).
 *
 * Deck building (ui), beside the category filter of `ReadOnlyDeckList`. It names
 * the stacks and the text with the builder's words. The choice is this
 * browser's (`reader-view-preferences`).
 *
 * @module deck/ReaderViewSwitch
 */
import { LayoutGrid, List, Rows3, Text } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  SegmentedControl,
  type SegmentedOption,
} from "@/components/ui/SegmentedControl";
import { useShownReaderView } from "@/hooks/useShownReaderView";
import {
  chooseReaderView,
  type ReaderView,
} from "@/lib/ui/reader-view-preferences";

/** One icon per view, the one on screen pressed. */
export function ReaderViewSwitch() {
  const t = useTranslations("deck.share");
  const tViews = useTranslations("builder.viewMode");
  const view = useShownReaderView();
  const views: readonly SegmentedOption<ReaderView>[] = [
    {
      value: "list",
      label: t("listView"),
      icon: <List className="h-4 w-4" />,
      hideLabel: true,
    },
    {
      value: "cards",
      label: t("cardsView"),
      icon: <LayoutGrid className="h-4 w-4" />,
      hideLabel: true,
    },
    {
      value: "stacks",
      label: tViews("stacksView"),
      // Three rows on their side are three columns.
      icon: <Rows3 className="h-4 w-4 rotate-90" />,
      hideLabel: true,
    },
    {
      value: "text",
      label: tViews("textView"),
      icon: <Text className="h-4 w-4" />,
      hideLabel: true,
    },
  ];
  return (
    <SegmentedControl
      aria-label={t("layout")}
      options={views}
      value={view}
      onChange={chooseReaderView}
      // Under a finger, every control is a 44 px target (I-117 requirement 6.1).
      className="shrink-0 [@media(pointer:coarse)]:[&_button]:min-h-11 [@media(pointer:coarse)]:[&_button]:min-w-11 [@media(pointer:coarse)]:[&_button]:justify-center"
    />
  );
}
