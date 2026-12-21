/**
 * The product's mark and name.
 *
 * Shell (`components/layout`), used by the app header and by the landing page.
 * No hook and no `"use client"`, so either side can render it.
 *
 * @module layout/BrandMark
 */

interface BrandProps {
  readonly className?: string;
}

/**
 * The mark: an untapped card beside a tapped one, the two positions a Magic
 * card takes on the table. One colour, drawn in `currentColor`. The favicon
 * and the app icons draw the same two shapes.
 */
export function BrandMark({ className }: BrandProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={24}
      height={24}
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <rect x="1.2" y="5.6" width="8.6" height="12" rx="1.5" />
      <rect x="11.2" y="9" width="12" height="8.6" rx="1.5" />
    </svg>
  );
}
