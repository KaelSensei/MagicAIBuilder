"use client";
/**
 * The toast container: shows the toast store's messages at the bottom right,
 * each with a named dismiss button.
 *
 * Toasts sit in two live regions that are always mounted, a polite one and an
 * assertive one, so a screen reader hears each new toast by the kind's rule
 * (`lib/ui/toast-policy.ts`, WCAG 4.1.3). A live region inserted together with
 * its text is announced unreliably; one that already exists is not. A toast
 * stops its countdown while the pointer or focus is on it (WCAG 2.2.1).
 */
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { AnimatePresence } from "framer-motion";
import { motion } from "@/components/ui/motion";
import { X, CheckCircle2, AlertTriangle, Info, XCircle } from "lucide-react";
import { useCallbackToThisPage } from "@/hooks/useCallbackToThisPage";
import { useToastStore } from "@/hooks/useToast";
import type { Toast, ToastType } from "@/hooks/useToast";
import { Link } from "@/i18n/navigation";
import { authPageHref } from "@/lib/auth/callback-url";
import { toastAnnouncement } from "@/lib/ui/toast-policy";
import { cn } from "@/components/ui/utils";

const TOAST_STYLES: Record<ToastType, { icon: React.ReactNode }> = {
  success: {
    icon: <CheckCircle2 className="h-4 w-4 shrink-0 text-green-500" />,
  },
  error: {
    icon: <XCircle className="h-4 w-4 shrink-0 text-red-500" />,
  },
  warning: {
    icon: <AlertTriangle className="h-4 w-4 shrink-0 text-amber-500" />,
  },
  info: {
    icon: <Info className="h-4 w-4 shrink-0 text-[var(--accent-text)]" />,
  },
};

/** The toasts on screen, split by how a screen reader announces them, in their order. */
interface AnnouncedToasts {
  readonly polite: readonly Toast[];
  readonly assertive: readonly Toast[];
}

/** Splits the toasts by announcement in one pass, keeping their order. */
function byAnnouncement(toasts: readonly Toast[]): AnnouncedToasts {
  const polite: Toast[] = [];
  const assertive: Toast[] = [];
  for (const toast of toasts) {
    if (toastAnnouncement(toast.type) === "assertive") assertive.push(toast);
    else polite.push(toast);
  }
  return { polite, assertive };
}

/**
 * Keeps the toast's countdown stopped while `held` is true, and gives it a
 * fresh reading time once it is not. A toast removed while held stays
 * removed: the store ignores a release of an unknown id.
 */
function useHoldWhile(id: string, held: boolean): void {
  const hold = useToastStore((state) => state.hold);
  const release = useToastStore((state) => state.release);
  useEffect(() => {
    if (!held) return;
    hold(id);
    return () => release(id);
  }, [id, held, hold, release]);
}

/** The way to sign in and come back to this page; following it closes the toast. */
function SignInLink({ onFollow }: { readonly onFollow: () => void }) {
  const t = useTranslations("collection");
  return (
    <Link
      href={authPageHref("/auth/signin", useCallbackToThisPage())}
      onClick={onFollow}
      className="shrink-0 py-1 text-sm font-medium text-[var(--accent-text)] underline"
    >
      {t("signIn")}
    </Link>
  );
}

/** One toast: its icon, its text, its sign-in link if any, and its dismiss button. */
function ToastItem({ toast }: { readonly toast: Toast }) {
  const t = useTranslations("common");
  // A toast raised by a catalog key (`LocalizedToastKey`) is translated here,
  // the one place with a locale, with its values (card names, counts); the
  // keys span namespaces, hence no prefix.
  const translate = useTranslations();
  const remove = useToastStore((state) => state.remove);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  useHoldWhile(toast.id, hovered || focused);

  return (
    <motion.div
      className={cn(
        "pointer-events-auto flex min-w-[240px] max-w-[min(360px,calc(100vw-2rem))] items-center gap-3 rounded-[var(--lumen-radius-lg)] border border-[var(--line)] bg-[var(--surface)] px-4 py-3 text-[var(--text-primary)] shadow-[var(--lumen-shadow-md)]"
      )}
      initial={{ opacity: 0, x: 48, scale: 0.95 }}
      animate={{ opacity: 1, x: 0, scale: 1 }}
      exit={{ opacity: 0, x: 48, scale: 0.95 }}
      transition={{ duration: 0.2 }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
    >
      {TOAST_STYLES[toast.type].icon}
      <span className="flex-1 text-sm leading-tight text-[var(--text-primary)]">
        {typeof toast.message === "string"
          ? toast.message
          : translate(toast.message.key, toast.message.values)}
      </span>
      {typeof toast.message === "object" && toast.message.offersSignIn && (
        <SignInLink onFollow={() => remove(toast.id)} />
      )}
      <button
        type="button"
        onClick={() => remove(toast.id)}
        className="rounded p-0.5 text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]"
        aria-label={t("actions.dismiss")}
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </motion.div>
  );
}

/**
 * The toasts on screen, bottom right; errors sit nearest the corner. The stack
 * keeps 1rem from the corner on top of the bottom and right safe-area insets
 * (I-40 requirement 2.1): it is fixed to the viewport, so the body's side
 * padding does not move it.
 */
export function ToastContainer() {
  const toasts = useToastStore((state) => state.toasts);
  const { polite, assertive } = byAnnouncement(toasts);

  return (
    <div className="fixed safe-bottom-4 safe-right-4 z-[9999] flex flex-col pointer-events-none max-md:[body:has([data-phone-toolbar])_&]:mb-32">
      <div className="flex flex-col gap-2" aria-live="polite">
        <AnimatePresence>
          {polite.map((toast) => (
            <ToastItem key={toast.id} toast={toast} />
          ))}
        </AnimatePresence>
      </div>
      <div className="flex flex-col gap-2 not-empty:mt-2" aria-live="assertive">
        <AnimatePresence>
          {assertive.map((toast) => (
            <ToastItem key={toast.id} toast={toast} />
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}
