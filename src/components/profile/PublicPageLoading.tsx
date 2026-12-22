/**
 * What the public pages show while they load: a deck, its table view, a
 * player's profile, or a set of decks, each in the shape of its page.
 *
 * Public pages (ui), used by their `loading.tsx` files.
 *
 * @module profile/PublicPageLoading
 */
import { DeckShowcaseSkeleton } from "@/components/deck/DeckShowcaseSkeleton";
import { DECK_PAGE_CLASS } from "@/components/deck/deck-showcase-layout";
import {
  LIBRARY_GRID_CLASS,
  SkeletonHeaderBar,
} from "@/components/layout/RouteSkeleton";

interface PublicPageLoadingProps {
  /** Read by a screen reader while the page loads. */
  readonly label: string;
  /** The page to come. */
  readonly variant: "deck" | "decks" | "profile" | "table";
}

/** The page width of each variant: a profile has the width of My Decks. */
const PAGE_CLASS = {
  deck: DECK_PAGE_CLASS,
  decks: "mx-auto w-full max-w-4xl px-4 py-8",
  profile: "mx-auto w-full max-w-7xl px-4 pt-10 pb-20 sm:px-8",
  table: DECK_PAGE_CLASS,
} as const satisfies Record<PublicPageLoadingProps["variant"], string>;

/** A profile's avatar and name above its decks, laid out as the library. */
function ProfileSkeleton() {
  return (
    <div aria-hidden="true" className="motion-safe:animate-pulse">
      <div className="flex items-center gap-5">
        <div className="h-16 w-16 shrink-0 rounded-full bg-[var(--surface)]" />
        <div className="flex-1 space-y-3">
          <div className="h-8 w-48 max-w-full rounded bg-[var(--surface)]" />
          <div className="h-4 w-64 max-w-full rounded bg-[var(--surface)]" />
        </div>
      </div>
      <div className="mt-12 mb-6 border-b border-[var(--line)] pb-3">
        <div className="h-5 w-32 rounded bg-[var(--surface)]" />
      </div>
      <div className={LIBRARY_GRID_CLASS}>
        {[0, 1, 2, 3].map((slot) => (
          <div key={slot}>
            <div className="aspect-[11/8] rounded-[var(--lumen-radius-lg)] bg-[var(--surface)]" />
            <div className="mt-3 h-4 w-3/4 rounded bg-[var(--surface)]" />
            <div className="mt-2 h-3 w-1/2 rounded bg-[var(--surface)]" />
          </div>
        ))}
      </div>
    </div>
  );
}

/** A title above a grid of decks. */
function DeckGridSkeleton() {
  return (
    <div aria-hidden="true" className="motion-safe:animate-pulse">
      <div className="mb-8 flex items-center gap-4">
        <div className="flex-1 space-y-3">
          <div className="h-6 w-48 max-w-full rounded bg-[var(--surface)]" />
          <div className="h-4 w-44 rounded bg-[var(--surface)]" />
        </div>
      </div>
      <div className="mb-4 h-5 w-36 rounded bg-[var(--surface)]" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2].map((slot) => (
          <div
            key={slot}
            className="overflow-hidden rounded-xl border border-[var(--line)] bg-[var(--surface)]"
          >
            <div className="space-y-3 p-3">
              <div className="h-4 w-3/4 rounded bg-[var(--border)]" />
              <div className="h-3 w-1/2 rounded bg-[var(--border)]" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** A deck's name, its commander and the search box of its table view. */
function TableDeckSkeleton() {
  return (
    <div aria-hidden="true" className="motion-safe:animate-pulse">
      <div className="h-8 w-64 max-w-full rounded bg-[var(--surface)]" />
      <div className="mt-2 h-4 w-20 rounded bg-[var(--surface)]" />
      <div className="mt-6 aspect-[488/680] w-36 rounded-[var(--radius-card)] bg-[var(--surface)] sm:w-44" />
      <div className="mt-12 h-11 w-full rounded-[var(--radius-control)] bg-[var(--surface)] sm:max-w-sm" />
    </div>
  );
}

/** The loading state of a public page, announced once by its `label`. */
export function PublicPageLoading({ label, variant }: PublicPageLoadingProps) {
  return (
    <div className="flex min-h-screen flex-col bg-[var(--background)] text-[var(--text-primary)]">
      <SkeletonHeaderBar />
      <main id="main-content" className={PAGE_CLASS[variant]}>
        <output aria-busy="true" className="sr-only">
          {label}
        </output>
        {variant === "deck" && <DeckShowcaseSkeleton />}
        {variant === "profile" && <ProfileSkeleton />}
        {variant === "decks" && <DeckGridSkeleton />}
        {variant === "table" && <TableDeckSkeleton />}
      </main>
    </div>
  );
}
