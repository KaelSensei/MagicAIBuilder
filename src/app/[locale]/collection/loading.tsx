"use client";

import { useTranslations } from "next-intl";

/** Route fallback that retains collection-page structure during navigation. */
export default function Loading() {
  const t = useTranslations("collection");

  return (
    <main
      id="main-content"
      className="min-h-screen bg-[var(--background)] px-4 pt-10 pb-20 text-[var(--text-primary)] sm:px-8"
    >
      <output aria-busy="true" className="sr-only">
        {t("loading")}
      </output>
      <div
        aria-hidden="true"
        className="mx-auto max-w-7xl motion-safe:animate-pulse"
      >
        <div className="h-9 w-48 rounded bg-[var(--accent-soft)]" />
        <div className="mt-2 mb-8 h-5 w-full max-w-sm rounded bg-[var(--accent-soft)]" />
        <div className="mb-4 h-10 w-full max-w-md rounded bg-[var(--accent-soft)]" />
        <div className="divide-y divide-[var(--line)] rounded-[var(--lumen-radius-xl)] border border-[var(--line)] bg-[var(--surface)] px-3">
          {[0, 1, 2, 3, 4].map((slot) => (
            <div key={slot} className="py-3">
              <div className="h-4 w-1/3 rounded bg-[var(--accent-soft)]" />
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
