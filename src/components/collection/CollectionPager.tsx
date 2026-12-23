"use client";
/**
 * Moves through the pages of a large collection: the page before, the page
 * after, or any page from a list.
 *
 * Collection context, page UI. At either end a button stays reachable and does
 * nothing (`aria-disabled`), so a keyboard player who reaches the last page
 * does not lose their place.
 *
 * @module components/collection/CollectionPager
 */
import { useTranslations } from "next-intl";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { fieldShellClassName } from "@/components/ui/Input";
import { TOUCH_MIN_HEIGHT, TOUCH_MIN_WIDTH } from "@/components/ui/target-size";
import { cn } from "@/components/ui/utils";

const STEP_CLASS = cn(
  TOUCH_MIN_HEIGHT,
  TOUCH_MIN_WIDTH,
  "aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
);

interface CollectionPagerProps {
  /** The page shown, from 1. */
  readonly number: number;
  readonly count: number;
  /** Asks for a page; one past either end is the nearest page. */
  readonly onTurn: (number: number) => void;
}

/** Previous, "Page 3 of 167", Next. */
export function CollectionPager({
  number,
  count,
  onTurn,
}: CollectionPagerProps) {
  const t = useTranslations("collection.pages");
  return (
    <nav
      aria-label={t("label")}
      className="flex items-center gap-2 text-sm text-[var(--text-secondary)]"
    >
      <Button
        variant="secondary"
        size="icon"
        className={STEP_CLASS}
        aria-label={t("previous")}
        aria-disabled={number === 1}
        onClick={() => onTurn(number - 1)}
      >
        <ChevronLeft className="h-4 w-4" aria-hidden="true" />
      </Button>
      <span aria-hidden="true">{t("page")}</span>
      <select
        aria-label={t("page")}
        value={number}
        onChange={(event) => onTurn(Number(event.target.value))}
        className={cn(fieldShellClassName, TOUCH_MIN_HEIGHT, "h-9 px-2")}
      >
        {Array.from({ length: count }, (_, index) => index + 1).map((page) => (
          <option key={page} value={page}>
            {page}
          </option>
        ))}
      </select>
      <span className="whitespace-nowrap">{t("of", { count })}</span>
      <Button
        variant="secondary"
        size="icon"
        className={STEP_CLASS}
        aria-label={t("next")}
        aria-disabled={number === count}
        onClick={() => onTurn(number + 1)}
      >
        <ChevronRight className="h-4 w-4" aria-hidden="true" />
      </Button>
    </nav>
  );
}
