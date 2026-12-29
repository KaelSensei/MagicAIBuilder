"use client";
/**
 * A player's public profile: who they are, then their public decks.
 *
 * Community (ui). The decks are laid out as the library on My Decks is: the
 * commander's art whole above the name, no box around a tile.
 *
 * @module profile/PublicProfileView
 */
import { Link } from "@/i18n/navigation";
import { useFormatter, useTranslations } from "next-intl";
import { useState } from "react";
import { FollowButton } from "@/components/community/FollowButton";
import { HiddenNotice } from "@/components/community/HiddenNotice";
import { PlayerBadges } from "@/components/community/PlayerBadges";
import { ReportButton } from "@/components/community/ReportButton";
import { bracketTagClass } from "@/components/deck/bracket-badge-styles";
import { EmptyState } from "@/components/help/EmptyState";
import { LIBRARY_GRID_CLASS } from "@/components/layout/RouteSkeleton";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { useStoredFormatName } from "@/hooks/useStoredFormatName";
import { printedTargetBracket } from "@/lib/deck/printed-target-bracket";
import { normalizeScryfallImageUrl } from "@/lib/scryfall/images";
import type { FollowViewer } from "@/lib/social/follow-rules";
import type { PublicProfile } from "@/lib/social/public-profile";
import {
  imageLoadingAt,
  LIBRARY_FIRST_SCREEN,
} from "@/lib/ui/first-screen-images";

interface PublicProfileViewProps {
  readonly profile: PublicProfile;
  /** Who looks: only another player is offered to follow. */
  readonly viewer: FollowViewer;
}

/**
 * The avatar shown when a profile has no image or its image fails to load: a
 * neutral silhouette served from `public/`, so the fallback is a real `<img>`
 * named after the member and cannot itself fail on a remote host.
 */
const AVATAR_PLACEHOLDER_SRC = "/images/avatar-placeholder.svg";

/** The width of My Decks, so a player's decks line up as one's own do. */
const PROFILE_PAGE_CLASS =
  "mx-auto w-full max-w-7xl flex-1 px-4 pt-10 pb-20 sm:px-8";

/** A profile without a public deck, for its owner or for somebody else. */
function NoPublicDecks({ isOwn }: { readonly isOwn: boolean }) {
  const t = useTranslations();
  return (
    <EmptyState
      className="py-8"
      action={
        <ButtonLink href={isOwn ? "/decks" : "/precons"} variant="secondary">
          {isOwn ? t("help.myDecks") : t("profile.seePrecons")}
        </ButtonLink>
      }
      help="share-a-deck"
    >
      {isOwn ? t("profile.noPublicDecksOwn") : t("profile.noPublicDecks")}
    </EmptyState>
  );
}

export function PublicProfileView({ profile, viewer }: PublicProfileViewProps) {
  const [failedImage, setFailedImage] = useState<string | null>(null);
  const t = useTranslations("profile");
  const tDeck = useTranslations("deck");
  const formatName = useStoredFormatName();
  const format = useFormatter();
  const displayName = profile.name ?? profile.username;
  const memberSince = format.dateTime(new Date(profile.createdAt), {
    year: "numeric",
    month: "long",
  });

  return (
    <main id="main-content" className={PROFILE_PAGE_CLASS}>
      {profile.isHidden ? (
        <div className="mb-6">
          <HiddenNotice target={{ type: "profile", id: profile.id }} />
        </div>
      ) : null}
      <div className="flex items-center gap-5">
        {profile.image && profile.image !== failedImage ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={profile.image}
            alt={displayName}
            onError={() => setFailedImage(profile.image)}
            className="h-16 w-16 shrink-0 rounded-full border border-[var(--line)] object-cover"
          />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={AVATAR_PLACEHOLDER_SRC}
            alt={displayName}
            className="h-16 w-16 shrink-0 rounded-full border border-[var(--line)] bg-[var(--surface)] p-4"
          />
        )}
        <div className="flex min-w-0 flex-col gap-2">
          <h1 className="text-[28px] leading-9 font-semibold tracking-tight text-[var(--text-primary)]">
            {displayName}
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            {t("memberSince", {
              username: profile.username,
              date: memberSince,
            })}
            {" · "}
            {t("followingCount", { count: profile.followingCount })}
          </p>
          <PlayerBadges badges={profile.badges} />
          <FollowButton
            username={profile.username}
            initialFollowing={profile.isFollowing}
            initialFollowerCount={profile.followerCount}
            viewer={viewer}
          />
          {viewer === "owner" ? null : (
            <ReportButton target={{ type: "profile", id: profile.id }} />
          )}
        </div>
      </div>

      <section className="mt-12">
        <h2 className="mb-6 flex items-baseline gap-2 border-b border-[var(--line)] pb-3 text-[15px] font-semibold text-[var(--text-primary)]">
          {t("publicDecks")}
          <span className="text-sm font-normal text-[var(--text-secondary)] tabular-nums">
            {profile.decks.length}
          </span>
        </h2>

        {profile.decks.length === 0 ? (
          <NoPublicDecks isOwn={viewer === "owner"} />
        ) : (
          <div className={LIBRARY_GRID_CLASS}>
            {profile.decks.map((deck, index) => {
              const commander = deck.cards[0];
              const bracket = printedTargetBracket(deck);
              return (
                <Link
                  key={deck.id}
                  href={`/deck/${deck.id}`}
                  className="group block rounded-[var(--lumen-radius-lg)] focus-visible:outline-offset-4"
                >
                  {/* 11 / 8 is the ratio of a Scryfall art crop: the art stays whole. */}
                  <div className="aspect-[11/8] overflow-hidden rounded-[var(--lumen-radius-lg)] bg-[var(--surface-elevated)]">
                    {commander?.artCropUri ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        {...imageLoadingAt(index, LIBRARY_FIRST_SCREEN)}
                        src={normalizeScryfallImageUrl(commander.artCropUri)}
                        alt={commander.name}
                        className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
                      />
                    ) : (
                      <div className="h-full w-full" />
                    )}
                  </div>

                  <div className="pt-3">
                    <p className="truncate text-[15px] leading-5 font-semibold text-[var(--text-primary)]">
                      {deck.name}
                    </p>
                    {commander && (
                      <p className="mt-0.5 truncate text-sm text-[var(--text-secondary)]">
                        {commander.name}
                      </p>
                    )}
                    <div className="flex items-center gap-2 mt-2">
                      {bracket === null ? null : (
                        <span
                          className={`rounded border px-1 text-xs leading-[18px] font-medium tabular-nums ${bracketTagClass(bracket)}`}
                        >
                          B{bracket}
                        </span>
                      )}
                      <span className="text-xs text-[var(--text-secondary)]">
                        {formatName(deck.format)}
                      </span>
                      {deck.isAIGenerated && (
                        <span className="text-xs font-medium text-[var(--text-secondary)]">
                          {tDeck("card.aiBadge")}
                        </span>
                      )}
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}
