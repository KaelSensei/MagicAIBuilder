/**
 * The Game Changers and banlist page.
 *
 * Signed-out visitors can read it (`src/lib/auth/public-paths.ts`), and it is
 * offered to search engines with its canonical address and its English and
 * French versions (I-34 slice 2). Metadata comes from the `rules.gameChangers`
 * entry of the `metadata` catalogue.
 */
import { Suspense } from "react";
import { Header } from "@/components/layout/Header";
import {
  currentCommanderRules,
  GAME_CHANGER_CATEGORIES,
} from "@/modules/format-rules";
import { GameChangersPageClient } from "@/modules/rules-reference/ui/GameChangersPageClient";
import { indexedPageMetadata } from "@/lib/seo/page-metadata";

export const generateMetadata = indexedPageMetadata(
  "rules.gameChangers",
  "/rules/game-changers"
);

export default function GameChangersPage() {
  const { announcedOn, url } = currentCommanderRules();
  const catalogue = {
    categories: GAME_CHANGER_CATEGORIES,
    source: { announcedOn, url },
  };
  return (
    <div className="flex flex-col min-h-screen bg-[var(--background)] text-[var(--text-primary)]">
      <Header />
      <Suspense fallback={null}>
        <GameChangersPageClient catalogue={catalogue} />
      </Suspense>
    </div>
  );
}
