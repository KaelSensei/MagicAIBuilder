/**
 * `/stats`: one year of the signed-in player's deck statistics (I-60 slice 2,
 * requirement 2.1), private to its owner.
 *
 * The middleware sends a signed-out visitor to sign-in (`/stats` is not in
 * `public-paths.ts`); this page does the same for a session whose account is
 * gone. The current year is read in-process, as `/u/[username]` reads its
 * profile, and handed to the client view, which reads other years and all
 * decks from `GET /api/user/stats`. A failed read is logged and left to the client view,
 * whose own read shows a message and a retry.
 */
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Header } from "@/components/layout/Header";
import { PlayerStatsView } from "@/components/stats/PlayerStatsView";
import { readCurrentSession } from "@/lib/auth/session-registry/current-session";
import { redirectToSignIn } from "@/lib/auth/redirect-to-sign-in";
import {
  readPlayerStatsReport,
  type PlayerStatsReadResult,
} from "@/lib/deck/player-stats-read";
import { logger } from "@/lib/logger";

interface Params {
  readonly params: Promise<{ locale: string }>;
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("stats");
  return { title: t("eyebrow"), robots: { index: false } };
}

export default async function StatsPage({ params }: Params) {
  const { locale } = await params;
  const viewer = await readCurrentSession();
  if (
    viewer.kind === "guest" ||
    viewer.kind === "ended" ||
    viewer.kind === "password-change-due"
  ) {
    return redirectToSignIn("/stats", locale);
  }

  const now = new Date();
  // With no answer about the session, the view asks the API again itself.
  const read =
    viewer.kind === "unknown"
      ? null
      : await readCurrentYear(viewer.user.id, now);
  if (read?.kind === "no-account") return redirectToSignIn("/stats", locale);

  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--text-primary)]">
      <Header />
      <main
        id="main-content"
        className="mx-auto w-full max-w-5xl px-4 py-10 md:px-6"
      >
        <PlayerStatsView
          initialReport={read?.kind === "found" ? read.report : null}
          initialYear={now.getUTCFullYear()}
        />
      </main>
    </div>
  );
}

/**
 * The current year's report, read in-process.
 *
 * @returns the read's result, or null when the read failed (logged), so the
 *   client view reads again and offers a retry
 */
async function readCurrentYear(
  userId: string,
  now: Date
): Promise<PlayerStatsReadResult | null> {
  try {
    return await readPlayerStatsReport({
      userId,
      scope: null,
      year: null,
      now,
    });
  } catch (error) {
    logger.error(error instanceof Error ? error : String(error), "/stats");
    return null;
  }
}
