"use client";
/**
 * The frame of both project pages: the way back, the title, and the column they are read in.
 *
 * Deck building context (ui).
 *
 * @module components/deck/projects/ProjectPageFrame
 */
import type { ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import { ButtonLink } from "@/components/ui/ButtonLink";

interface ProjectPageFrameProps {
  readonly back: { readonly href: string; readonly label: string };
  /** The player's own words on a project's page, so it breaks anywhere. */
  readonly title: string;
  /** Under the title. */
  readonly lead?: ReactNode;
  readonly children: ReactNode;
}

export function ProjectPageFrame({
  back,
  title,
  lead,
  children,
}: ProjectPageFrameProps) {
  return (
    <main
      id="main-content"
      className="flex-1 overflow-y-auto px-4 pt-6 pb-20 text-sm text-[var(--text-secondary)] sm:px-8"
    >
      <div className="mx-auto max-w-5xl space-y-6">
        <header className="space-y-3">
          <ButtonLink href={back.href} variant="ghost" className="-ml-3.5">
            <ArrowLeft className="size-4" aria-hidden="true" />
            {back.label}
          </ButtonLink>
          <h1 className="text-[28px] leading-9 font-semibold tracking-tight [overflow-wrap:anywhere] text-[var(--text-primary)]">
            {title}
          </h1>
          {lead}
        </header>
        {children}
      </div>
    </main>
  );
}
