/**
 * What a route shows while it loads: the page's own shape, empty.
 *
 * Shell (`components/layout`). A skeleton keeps the widths, columns and
 * hairlines of the loaded page, so nothing moves when the page takes its place.
 *
 * @module layout/RouteSkeleton
 */
import { cn } from "@/components/ui/utils";

interface RouteSkeletonProps {
  /** Read by a screen reader while the route loads. */
  readonly label: string;
}

/** A line of text or a control to come. Its size comes from `className`. */
export function SkeletonBlock({ className }: { readonly className: string }) {
  return <div className={cn("rounded bg-[var(--accent-soft)]", className)} />;
}

/** The bar every page has at its top. */
export function SkeletonHeaderBar() {
  return (
    <div
      aria-hidden="true"
      className="safe-h-16 shrink-0 border-b border-[var(--line)]"
    />
  );
}

const DECK_ROWS = [0, 1, 2, 3, 4, 5, 6, 7] as const;

/**
 * The editor's workspace: its title bar, then the search, the deck and the
 * figures as three flush panels parted by hairlines. Below `lg` the editor
 * shows one panel at a time and opens on the deck, so the skeleton does too.
 *
 * @param props - Accessible loading label
 * @returns The editor skeleton
 */
export function EditorRouteSkeleton({ label }: RouteSkeletonProps) {
  return (
    <main
      id="main-content"
      className="flex h-screen flex-col overflow-hidden bg-[var(--background)] text-[var(--text-primary)]"
    >
      <output aria-busy="true" className="sr-only">
        {label}
      </output>
      <SkeletonHeaderBar />
      <div
        aria-hidden="true"
        className="flex min-h-0 flex-1 flex-col motion-safe:animate-pulse"
      >
        <div className="flex items-center gap-3 border-b border-[var(--line)] px-3 py-3 md:px-6">
          <SkeletonBlock className="h-5 w-48" />
        </div>
        <div className="flex min-h-0 flex-1">
          <div className="hidden w-[300px] shrink-0 space-y-3 border-r border-[var(--line)] p-4 lg:block">
            <SkeletonBlock className="h-9" />
            <SkeletonBlock className="h-9" />
          </div>
          <div className="min-w-0 flex-1 space-y-4 p-4">
            {DECK_ROWS.map((row) => (
              <SkeletonBlock key={row} className="h-5" />
            ))}
          </div>
          <div className="hidden w-[300px] shrink-0 space-y-3 border-l border-[var(--line)] p-4 lg:block">
            <SkeletonBlock className="h-4 w-1/2" />
            <SkeletonBlock className="h-24" />
          </div>
        </div>
      </div>
    </main>
  );
}

/**
 * One deck of the library to come: the art on top, then the name, the
 * commander and the status line, at the sizes `HomeDeckCard` gives them.
 *
 * @returns A skeleton with the shape of a deck card
 */
export function LibraryCardSkeleton() {
  return (
    <div
      data-testid="library-card-skeleton"
      className="motion-safe:animate-pulse"
    >
      <div className="aspect-[11/8] rounded-[var(--lumen-radius-lg)] bg-[var(--accent-soft)]" />
      <SkeletonBlock className="mt-3 h-5 w-2/3" />
      <SkeletonBlock className="mt-1 h-4 w-1/2" />
      <SkeletonBlock className="mt-2.5 h-4 w-1/3" />
    </div>
  );
}

/** The columns of the library, shared by the page and its skeleton. */
export const LIBRARY_GRID_CLASS =
  "grid grid-cols-1 gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4";

const LIBRARY_CARDS = [0, 1, 2, 3] as const;

/**
 * The library: its title, its search row and one row of {@link LibraryCardSkeleton}.
 *
 * @param props - Accessible loading label
 * @returns The library skeleton
 */
export function LibraryRouteSkeleton({ label }: RouteSkeletonProps) {
  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--text-primary)]">
      <SkeletonHeaderBar />
      <main
        id="main-content"
        className="mx-auto w-full max-w-7xl px-4 pt-10 pb-20 sm:px-8"
      >
        <output aria-busy="true" className="sr-only">
          {label}
        </output>
        <div aria-hidden="true">
          <div className="mb-5 space-y-6 motion-safe:animate-pulse">
            <SkeletonBlock className="h-9 w-48" />
            <SkeletonBlock className="h-10 w-full" />
          </div>
          <div className={LIBRARY_GRID_CLASS}>
            {LIBRARY_CARDS.map((card) => (
              <LibraryCardSkeleton key={card} />
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}
