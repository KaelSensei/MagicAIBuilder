/**
 * `/decks/[deckId]/complete`: completes one of the player's decks from their collection (I-76).
 *
 * App shell. Signed-in players only, through the middleware; the route it calls checks the deck's
 * owner.
 *
 * @module app/decks/complete
 */
import { Header } from "@/components/layout/Header";
import { DeckCompletion } from "@/components/deck/DeckCompletion";

interface CompleteDeckPageProps {
  readonly params: Promise<{ readonly deckId: string }>;
}

/** The app's header and the proposal. */
export default async function CompleteDeckPage({
  params,
}: CompleteDeckPageProps) {
  const { deckId } = await params;
  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--text-primary)]">
      <Header />
      <main
        id="main-content"
        className="mx-auto w-full max-w-3xl px-4 py-8 md:px-6"
      >
        <DeckCompletion deckId={deckId} />
      </main>
    </div>
  );
}
