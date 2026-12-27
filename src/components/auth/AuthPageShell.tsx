"use client";

import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { ArrowLeft } from "lucide-react";
import { ReportProblemLine } from "@/components/bug-report/ReportProblemLine";
import { BrandMark } from "@/components/layout/BrandMark";
import { StatusIcon } from "@/components/ui/StatusIcon";

interface AuthPageShellProps {
  readonly subtitle: string;
  readonly error?: string;
  readonly children: React.ReactNode;
}

/**
 * Shared shell for auth pages (sign-in / sign-up).
 * Renders the centered layout, logo, optional error banner and slot for form content.
 * These pages have no header, so the shell is their main landmark.
 * The error banner is an alert (`role="alert"`), announced as soon as it appears.
 *
 * A "Back to home" link leads the page: an installed app has no browser
 * toolbar, and one opened on a private page lands here with no history behind
 * it, so the page offers its own way back (I-40 requirement 2.2).
 */
export function AuthPageShell({
  subtitle,
  error,
  children,
}: AuthPageShellProps) {
  const t = useTranslations("auth");

  return (
    <main
      id="main-content"
      className="min-h-screen flex items-center justify-center bg-[var(--background)] px-4"
    >
      <div className="w-full max-w-sm space-y-6">
        {/* `min-h-6`: the 24 px target of WCAG 2.2 SC 2.5.8
            (https://www.w3.org/TR/WCAG22/#target-size-minimum, read 2026-11-26). */}
        <Link
          href="/"
          className="inline-flex min-h-6 items-center gap-1.5 text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          {t("backToHome")}
        </Link>

        {/* Logo */}
        <div className="flex flex-col items-center gap-2">
          <Link
            href="/"
            className="flex items-center gap-2 text-[var(--text-primary)]"
          >
            <BrandMark className="h-8 w-8" />
            <span className="text-xl font-semibold tracking-tight">
              MagicAIBuilder
            </span>
          </Link>
          <p className="text-sm text-[var(--text-secondary)]">{subtitle}</p>
        </div>

        {/* Error banner. An alert, so a screen reader says a failed sign-in
            or sign-up without the player moving focus (WCAG 4.1.3). The form
            clears the error before each submit, so a repeated failure mounts
            the banner again and is announced again. */}
        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 bg-[var(--tone-danger-fill)] border border-[var(--tone-danger-border)] text-[var(--tone-danger)] text-sm px-4 py-2 rounded-lg"
          >
            <StatusIcon status="error" className="mt-0.5 h-4 w-4" />
            <span className="min-w-0">{error}</span>
          </div>
        )}

        {children}

        <ReportProblemLine />
      </div>
    </main>
  );
}
