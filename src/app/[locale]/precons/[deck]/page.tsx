/**
 * One official precon: its full list, and the way to open it as one's own deck
 * (I-17 slice 2).
 *
 * Signed-out visitors can read it, as everything under `/precons`
 * (`src/lib/auth/public-paths.ts`). `deck` is the precon's id in the catalogue;
 * one it does not hold is not found.
 *
 * Rendered at each visit from a copy kept ten minutes (`precon-deck-read.ts`):
 * a `generateStaticParams` made the line page answer 404 under `/fr`
 * (`precons/lines/[line]/page.tsx`).
 */
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Header } from "@/components/layout/Header";
import { PreconDeckView } from "@/components/precon/PreconDeckView";
import type { PreconDeck } from "@/lib/precon/precon-deck";
import { preconDeckMetadata } from "@/lib/precon/precon-deck-metadata";
import { loadPreconDeck } from "@/lib/precon/precon-deck-read";

/** The route's segments, as Next.js supplies them. */
interface PreconDeckPageProps {
  readonly params: Promise<{ readonly locale: string; readonly deck: string }>;
}

/** The deck the address names; not found when the catalogue holds none. */
async function deckOf(
  params: PreconDeckPageProps["params"]
): Promise<PreconDeck> {
  const { deck } = await params;
  const found = await loadPreconDeck(deck);
  if (found === null) notFound();
  return found;
}

/** Title, description and addresses of the deck (`preconDeckMetadata`). */
export async function generateMetadata({
  params,
}: PreconDeckPageProps): Promise<Metadata> {
  const { locale } = await params;
  return preconDeckMetadata(locale, await deckOf(params));
}

/** The deck's page. No session is read on the server. */
export default async function PreconDeckPage({ params }: PreconDeckPageProps) {
  const deck = await deckOf(params);
  return (
    <div className="flex min-h-screen flex-col bg-[var(--background)] text-[var(--text-primary)]">
      <Header />
      <PreconDeckView deck={deck} />
    </div>
  );
}
