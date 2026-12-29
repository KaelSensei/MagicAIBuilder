/**
 * The one-line header of a page opened by a link: a deck or a wishlist.
 *
 * Layout. A link holder may have no account, so only the way home is offered.
 *
 * @module components/layout/ShareTopBar
 */
import { BrandMark } from "@/components/layout/BrandMark";
import { Link } from "@/i18n/navigation";

/** @param props.status - what the page is, beside the way home */
export function ShareTopBar({ status }: { readonly status: string }) {
  return (
    <div className="flex h-16 items-center justify-between border-b border-[var(--line)] px-4 md:px-6">
      <Link
        href="/"
        className="flex items-center gap-2.5 text-[0.9375rem] font-semibold text-[var(--text-primary)]"
      >
        <BrandMark />
        MagicAIBuilder
      </Link>
      <span className="text-[0.8125rem] text-[var(--text-secondary)]">
        {status}
      </span>
    </div>
  );
}
