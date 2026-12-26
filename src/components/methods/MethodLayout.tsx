/**
 * The blocks the methods page is laid out with: a section at an anchor, and a
 * labelled part.
 *
 * Site context, ui; no state, rendered on the server.
 *
 * @module components/methods/MethodLayout
 */
import type { ReactNode } from "react";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";

/** A link that a finger can press. */
export const LINK_CLASS = `inline-flex min-h-6 items-center ${TOUCH_MIN_HEIGHT} text-[var(--text-primary)] underline decoration-[var(--border)] underline-offset-4`;

/** Text to read, no wider than the eye follows. */
export const BODY_CLASS = "max-w-[64ch] text-[0.9375rem] leading-6";

/** One part of a method, such as what is counted, under its label. */
export function Part({
  label,
  children,
}: {
  readonly label: string;
  readonly children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1 sm:grid sm:grid-cols-[10rem_minmax(0,1fr)] sm:gap-4">
      <dt className="text-sm font-medium text-[var(--text-secondary)]">
        {label}
      </dt>
      <dd className={BODY_CLASS}>{children}</dd>
    </div>
  );
}

/** A section other pages and the contents lead to by its anchor. */
export function Section({
  id,
  title,
  note,
  children,
}: {
  readonly id: string;
  readonly title: string;
  readonly note?: string;
  readonly children: ReactNode;
}) {
  const headingId = `${id}-name`;

  return (
    <section
      id={id}
      aria-labelledby={headingId}
      className="flex scroll-mt-20 flex-col gap-4 border-t border-[var(--line)] pt-5"
    >
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h2 id={headingId} className="text-lg font-semibold">
          {title}
        </h2>
        {note === undefined ? null : (
          <span className="text-[0.8125rem] text-[var(--text-secondary)]">
            {note}
          </span>
        )}
      </div>
      {children}
    </section>
  );
}
