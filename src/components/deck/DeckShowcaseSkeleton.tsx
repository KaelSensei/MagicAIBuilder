/**
 * The page of a deck someone else built while it loads: the commander's place,
 * the title and its facts, then the list in columns.
 *
 * Deck building (ui). It takes its measures from `deck-showcase-layout`, as
 * `DeckShowcase` and `ReadOnlyDeckList` do.
 *
 * @module deck/DeckShowcaseSkeleton
 */
import { SkeletonBlock } from "@/components/layout/RouteSkeleton";
import {
  LIST_COLUMNS_CLASS,
  LIST_FILTER_CLASS,
  SHOWCASE_ASIDE_CLASS,
  SHOWCASE_CARDS_CLASS,
  SHOWCASE_GRID_CLASS,
} from "./deck-showcase-layout";

/** How many lines each category shows: uneven, as a real deck's are. */
const GROUP_SIZES = [9, 6, 10, 7, 8, 5] as const;

/** One category to come: its name on a hairline, then its lines. */
function GroupSkeleton({ size }: { readonly size: number }) {
  return (
    <div className="mb-8 break-inside-avoid-column">
      <div className="border-b border-[var(--line)] pb-1.5">
        <SkeletonBlock className="h-5 w-24" />
      </div>
      <div className="pt-1">
        {Array.from({ length: size }, (_, line) => (
          <div key={line} className="flex h-7 items-center justify-between">
            <SkeletonBlock className="h-3.5 w-3/5" />
            <SkeletonBlock className="h-3.5 w-8" />
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * The frame of `DeckShowcase`, empty. It announces nothing itself: the page
 * around it does.
 */
export function DeckShowcaseSkeleton() {
  return (
    <div aria-hidden="true" className="motion-safe:animate-pulse">
      <div className={SHOWCASE_GRID_CLASS}>
        <div className="lg:col-start-2">
          <SkeletonBlock className="h-9 w-80 max-w-full md:h-11" />
          <SkeletonBlock className="mt-4 h-5 w-64 max-w-full" />
        </div>
        <div className={SHOWCASE_ASIDE_CLASS}>
          <div className="flex gap-5 lg:block">
            <div className={SHOWCASE_CARDS_CLASS}>
              <div
                data-testid="card-place"
                className="aspect-[488/680] rounded-[var(--radius-card)] bg-[var(--accent-soft)]"
              />
            </div>
            <div className="min-w-0 flex-1 lg:mt-5">
              <SkeletonBlock className="h-9" />
            </div>
          </div>
        </div>
        <div className="min-w-0 lg:col-start-2">
          <div className={LIST_FILTER_CLASS}>
            <SkeletonBlock className="my-2.5 h-5 w-72 max-w-full" />
          </div>
          <div className={LIST_COLUMNS_CLASS}>
            {GROUP_SIZES.map((size) => (
              <GroupSkeleton key={size} size={size} />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
