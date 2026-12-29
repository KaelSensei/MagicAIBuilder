"use client";
/**
 * Written reviews left on a public deck, newest first, each with its author
 * chip and stars. Community context (ui); renders the reviews as the ratings
 * route serves them (`ReviewResponse`), so the list never needs the fields the
 * route sends but no page shows.
 */
import { useTranslations } from "next-intl";
import { EmptyState } from "@/components/help/EmptyState";
import { useLinkedItem } from "@/hooks/useLinkedItem";
import type { ReviewResponse } from "@/lib/community/community-contracts";
import { reviewAnchorOf } from "@/lib/community/reports/item-anchor";
import { HiddenNotice } from "./HiddenNotice";
import { ReportButton } from "./ReportButton";
import { StarRating } from "./StarRating";
import { UserChip } from "./UserChip";

interface ReviewListProps {
  readonly reviews: readonly ReviewResponse[];
}

/**
 * One review. Everyone is offered to report it, its author too: the list does
 * not know who wrote what, and the report route refuses the author. Only a
 * hidden review is known to be the reader's own: it is sent to nobody else.
 */
function ReviewItem({ review }: { readonly review: ReviewResponse }) {
  const linked = useLinkedItem<HTMLLIElement>(reviewAnchorOf(review.id));
  return (
    <li {...linked} className="flex flex-col gap-1.5">
      <div className="flex items-center gap-2">
        <UserChip {...review.author} />
        <StarRating value={review.rating} size="sm" />
      </div>
      <p className="text-sm font-medium wrap-anywhere text-[var(--text-primary)]">
        {review.title}
      </p>
      <p className="text-sm text-[var(--text-secondary)] whitespace-pre-wrap wrap-anywhere">
        {review.body}
      </p>
      {review.isHidden ? (
        <HiddenNotice target={{ type: "review", id: review.id }} />
      ) : (
        <div>
          <ReportButton target={{ type: "review", id: review.id }} />
        </div>
      )}
    </li>
  );
}

export function ReviewList({ reviews }: ReviewListProps) {
  const t = useTranslations("deck.ratings");

  if (reviews.length === 0) {
    return (
      // No page of the help speaks of reviews; the form that writes one is above.
      <EmptyState>{t("noReviews")}</EmptyState>
    );
  }

  return (
    <ul className="flex flex-col gap-4 list-none p-0 m-0">
      {reviews.map((review) => (
        <ReviewItem key={review.id} review={review} />
      ))}
    </ul>
  );
}
