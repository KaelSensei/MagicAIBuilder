/**
 * One visit to a gift link: counted first, then read, and never explained.
 *
 * Collection context, application. An unknown link, one that was turned off or replaced, one that was
 * never a link, a table that does not exist yet and a failed read all answer `none`, so that nobody
 * learns which links existed.
 *
 * @module collection/wanted/gifts/gift-page-visit
 */
import { isMissingColumn, isMissingTable } from "@/lib/db/prisma-errors";
import { logger } from "@/lib/logger";
import { getClientIp, type RateLimitDecision } from "@/lib/rate-limit";
import type { GiftPage, ReadGiftPage } from "./gift-page";

/** What a visit needs. */
export interface GiftVisitPorts {
  readonly read: ReadGiftPage;
  /** Counts one visit from an address. */
  readonly spend: (address: string) => Promise<RateLimitDecision>;
}

/** What the visitor asked for. */
export interface AskedGiftPage {
  readonly token: string;
  /** The `page` of the address, unchecked; anything but a number from 1 to 9999 is the first. */
  readonly page: unknown;
  readonly headers: Request["headers"];
}

/** What the page shows. */
export type GiftVisit =
  | { readonly kind: "open"; readonly page: GiftPage }
  | { readonly kind: "busy" }
  | { readonly kind: "none" };

const PAGE_NUMBER = /^[1-9]\d{0,3}$/;

const pageOf = (asked: unknown): number =>
  typeof asked === "string" && PAGE_NUMBER.test(asked) ? Number(asked) : 1;

/** @returns the visit, which never throws for a list that cannot be read */
export function makeGiftVisit({
  read,
  spend,
}: GiftVisitPorts): (asked: AskedGiftPage) => Promise<GiftVisit> {
  return async ({ token, page, headers }) => {
    const { allowed } = await spend(getClientIp({ headers }));
    if (!allowed) return { kind: "busy" };
    try {
      const found = await read(token, pageOf(page));
      return found ? { kind: "open", page: found } : { kind: "none" };
    } catch (error) {
      if (!isMissingTable(error) && !isMissingColumn(error)) {
        // The name alone: a query's message can quote the token, which opens the page.
        const name = error instanceof Error ? error.name : "unknown";
        logger.error(`A gift page was not read: ${name}`, "/wishlist/[token]");
      }
      return { kind: "none" };
    }
  };
}
