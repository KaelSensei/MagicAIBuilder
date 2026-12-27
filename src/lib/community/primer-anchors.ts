/**
 * One element id per heading of a primer (I-36 requirement 4.5).
 *
 * Community context, pure. A heading's link is shared and bookmarked, so the rule favours the
 * links that already exist: the first heading to use an id keeps it, and a number is added only
 * to the ones that repeat it.
 * Not responsible for: deriving an id from a heading's words (`primerHeadingId`).
 *
 * @module community/primer-anchors
 */

/**
 * Numbers the ids that repeat an earlier one: `-2` for the second heading, `-3` for the third.
 *
 * A number that some heading of the page was written with is skipped: in `Ramp`, `Ramp`,
 * `Ramp 2`, the last one keeps `primer-ramp-2` and the second takes `primer-ramp-3`. No other
 * clash can occur, because a numbered id ends with the hyphen and number added here, so two ids
 * that differ stay different once numbered.
 *
 * @param ids - the id each heading's words give, in document order
 * @returns one id per heading, all different, in the same order
 */
export function uniquePrimerAnchors(ids: readonly string[]): readonly string[] {
  const written = new Set(ids);
  const lastNumbers = new Map<string, number>();
  return ids.map((id) => {
    const last = lastNumbers.get(id);
    if (last === undefined) {
      lastNumbers.set(id, 1);
      return id;
    }
    let next = last + 1;
    while (written.has(`${id}-${next}`)) next += 1;
    lastNumbers.set(id, next);
    return `${id}-${next}`;
  });
}
