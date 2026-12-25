/**
 * The Game Changers and banlist page.
 *
 * Signed-out visitors can read it (`src/lib/auth/public-paths.ts`), and it is
 * offered to search engines with its canonical address and its English and
 * French versions (I-34 slice 2). Metadata comes from the `rules.gameChangers`
 * entry of the `metadata` catalogue.
 *
 * The page is prerendered with its Game Changers in it, so their images load
 * with the page. A copy older than ten minutes is still served at once, and
 * renewed behind the visitor's back: nobody waits for Scryfall, and a list the
 * server could not read is tried again within ten minutes.
 */
import { Header } from "@/components/layout/Header";
import {
  currentCommanderRules,
  GAME_CHANGER_CATEGORIES,
} from "@/modules/format-rules";
import { GameChangersPageClient } from "@/modules/rules-reference/ui/GameChangersPageClient";
import { loadServedGameChangers } from "@/modules/rules-reference/server";
import { indexedPageMetadata } from "@/lib/seo/page-metadata";

export const generateMetadata = indexedPageMetadata(
  "rules.gameChangers",
  "/rules/game-changers"
);

/** Seconds a prerendered copy is served before the next visit renews it. */
export const revalidate = 600;

interface GameChangersPageProps {
  readonly params: Promise<{ locale: string }>;
}

export default async function GameChangersPage({
  params,
}: GameChangersPageProps) {
  const { locale } = await params;
  const served = await loadServedGameChangers(locale);
  const { announcedOn, url } = currentCommanderRules();
  const catalogue = {
    categories: GAME_CHANGER_CATEGORIES,
    source: { announcedOn, url },
  };
  return (
    <div className="flex flex-col min-h-screen bg-[var(--background)] text-[var(--text-primary)]">
      <Header />
      <GameChangersPageClient catalogue={catalogue} served={served} />
    </div>
  );
}
