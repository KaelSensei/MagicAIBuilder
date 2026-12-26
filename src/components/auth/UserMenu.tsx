"use client";

import { useSession, signOut } from "next-auth/react";
import Image from "next/image";
import { Link } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import {
  BarChart3,
  Bell,
  Bookmark,
  BookOpen,
  Download,
  KeyRound,
  LogIn,
  LogOut,
  User,
  UserCog,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useOnboardingContext } from "@/components/onboarding/OnboardingProvider";
import { TOUCH_BUTTONS_INSIDE } from "@/components/ui/target-size";
import { cn } from "@/components/ui/utils";
import { afterOfflinePurge } from "@/lib/offline/purge";

/**
 * The avatar's outline, on the avatar rather than on its button: under a finger
 * the button is 44 px and the avatar stays 32.
 */
const AVATAR_RING_CLASS =
  "rounded-full ring-1 ring-[var(--line)] transition-shadow group-hover:ring-[var(--border)]";

export function UserMenu() {
  const t = useTranslations("auth");
  const { data: session, status } = useSession();
  const { resetOnboarding } = useOnboardingContext();
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const handleClose = useCallback(() => setOpen(false), []);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        handleClose();
      }
    }
    if (open) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [open, handleClose]);

  if (status === "loading") {
    return (
      <div className="w-8 h-8 rounded-full bg-[var(--surface-hover)] animate-pulse" />
    );
  }

  if (!session?.user) {
    return (
      <Link
        href="/auth/signin"
        className="flex [@media(pointer:coarse)]:min-h-11 items-center gap-1.5 text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)] px-3 py-1.5 rounded border border-[var(--line)] hover:border-[var(--border)] transition-colors"
      >
        <LogIn className="w-3.5 h-3.5" />
        {t("userMenu.signIn")}
      </Link>
    );
  }

  const initials = session.user.name
    ? session.user.name
        .split(" ")
        .map((w) => w[0])
        .join("")
        .toUpperCase()
        .slice(0, 2)
    : (session.user.email?.charAt(0).toUpperCase() ?? "?");

  return (
    <div className="relative" ref={menuRef}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="group flex [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:min-w-11 items-center justify-center rounded-full"
        aria-label={t("userMenu.menuLabel")}
      >
        {session.user.image ? (
          <Image
            src={session.user.image}
            alt={session.user.name ?? t("userMenu.avatarAlt")}
            width={32}
            height={32}
            className={cn(AVATAR_RING_CLASS, "object-cover")}
            referrerPolicy="no-referrer"
            unoptimized
          />
        ) : (
          <div
            className={cn(
              AVATAR_RING_CLASS,
              "w-8 h-8 bg-[var(--surface-elevated)] flex items-center justify-center text-[var(--text-primary)] text-xs font-medium"
            )}
          >
            {initials}
          </div>
        )}
      </button>

      {open && (
        <div
          className={cn(
            // The avatar stands on the left of the phone menu and on the right of
            // the header: the list opens towards the page in both.
            "absolute left-0 lg:left-auto lg:right-0 top-full mt-2 z-50 w-56 bg-[var(--surface)] border border-[var(--line)] rounded-lg shadow-lg py-1 [@media(pointer:coarse)]:[&_a]:min-h-11",
            TOUCH_BUTTONS_INSIDE
          )}
        >
          <div className="px-4 py-2 border-b border-[var(--line)]">
            <p className="text-sm font-medium text-[var(--text-primary)] truncate">
              {session.user.name}
            </p>
            <p className="text-xs text-[var(--text-secondary)] truncate">
              {session.user.email}
            </p>
          </div>

          <Link
            href="/profile"
            onClick={handleClose}
            className="flex items-center gap-2 px-4 py-2 text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-colors"
          >
            <User className="w-4 h-4" />
            {t("userMenu.profile")}
          </Link>

          <Link
            href="/stats"
            onClick={handleClose}
            className="flex items-center gap-2 px-4 py-2 text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-colors"
          >
            <BarChart3 className="w-4 h-4" />
            {t("userMenu.stats")}
          </Link>

          <Link
            href="/saved-decks"
            onClick={handleClose}
            className="flex items-center gap-2 px-4 py-2 text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-colors"
          >
            <Bookmark className="w-4 h-4" />
            {t("userMenu.savedDecks")}
          </Link>

          <Link
            href="/settings/api-keys"
            onClick={handleClose}
            className="flex items-center gap-2 px-4 py-2 text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-colors"
          >
            <KeyRound className="w-4 h-4" />
            {t("userMenu.apiKeys")}
          </Link>

          <Link
            href="/settings/account"
            onClick={handleClose}
            className="flex items-center gap-2 px-4 py-2 text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-colors"
          >
            <UserCog className="w-4 h-4" />
            {t("userMenu.account")}
          </Link>

          <Link
            href="/settings/notifications"
            onClick={handleClose}
            className="flex items-center gap-2 px-4 py-2 text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-colors"
          >
            <Bell className="w-4 h-4" />
            {t("userMenu.notifications")}
          </Link>

          {/* The install help sits with the settings pages (I-40 requirement 2.5). */}
          <Link
            href="/install"
            onClick={handleClose}
            className="flex items-center gap-2 px-4 py-2 text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-colors"
          >
            <Download className="w-4 h-4" />
            {t("userMenu.installApp")}
          </Link>

          <button
            type="button"
            onClick={async () => {
              handleClose();
              await resetOnboarding();
            }}
            className="w-full flex items-center gap-2 px-4 py-2 text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-colors"
          >
            <BookOpen className="w-4 h-4" />
            {t("userMenu.replayTutorial")}
          </button>

          <button
            type="button"
            onClick={() =>
              void afterOfflinePurge(() =>
                signOut({ callbackUrl: "/auth/signin" })
              )
            }
            className="w-full flex items-center gap-2 px-4 py-2 text-sm text-[var(--tone-danger)] hover:bg-[var(--surface-hover)] transition-colors"
          >
            <LogOut className="w-4 h-4" />
            {t("userMenu.signOut")}
          </button>
        </div>
      )}
    </div>
  );
}
