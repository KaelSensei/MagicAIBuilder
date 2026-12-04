/**
 * The one link to another site: Scryfall, EDHREC, a seller, a rules source.
 *
 * Shared kernel (app shell). An installed app shows no browser toolbar, so a
 * page on another origin opens outside the app window, where the player has
 * an address bar and the app keeps its place (I-40 requirement 2.3). The link
 * never hands the app's window to that site (`noopener`) nor tells it which
 * page sent the player (`noreferrer`). A link inside the app is next-intl's
 * `Link` and stays in the window. `outbound-links.test.ts` keeps every other
 * site's link on this component.
 *
 * @module components/ui/OutboundLink
 */
import type { ComponentPropsWithRef } from "react";

/** The link types every outbound link carries. */
const OUTBOUND_REL = ["noopener", "noreferrer"] as const;

/** What {@link OutboundLink} takes: an anchor, whose target it sets itself. */
export type OutboundLinkProps = Omit<
  ComponentPropsWithRef<"a">,
  "target" | "href" | "rel"
> & {
  /** An absolute URL on another site. */
  readonly href: string;
  /**
   * Link types added to `noopener noreferrer`, such as `nofollow ugc` on a
   * link a player wrote. A repeated type is named once.
   */
  readonly rel?: string;
};

/**
 * The link types of an outbound link: the two it always carries, then the
 * caller's, each once.
 *
 * @param extra - space-separated link types, or nothing
 * @returns the `rel` attribute's value
 */
function outboundRel(extra: string | undefined): string {
  const added = extra?.split(/\s+/).filter((type) => type !== "") ?? [];
  return [...new Set([...OUTBOUND_REL, ...added])].join(" ");
}

/**
 * Renders a link to another site that opens outside the app window.
 *
 * @param props - an anchor's props; `target` is always `_blank`
 * @returns the anchor
 */
export function OutboundLink({
  rel,
  children,
  ...anchor
}: Readonly<OutboundLinkProps>) {
  return (
    <a {...anchor} target="_blank" rel={outboundRel(rel)}>
      {children}
    </a>
  );
}
