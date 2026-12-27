/**
 * The place of a comment or a review on its deck's page, as the end of the
 * page's address: the queue writes it in a link, the page gives it to the
 * element.
 *
 * Community context, pure.
 *
 * @module community/reports/item-anchor
 */

/** The element id of a comment. */
export function commentAnchorOf(commentId: string): string {
  return `comment-${commentId}`;
}

/** The element id of a written review. */
export function reviewAnchorOf(reviewId: string): string {
  return `review-${reviewId}`;
}
