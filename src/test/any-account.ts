/**
 * The account read behind a page or route that asks who is signed in, for a
 * test that only says so through `auth()`: whoever the session names has an
 * account.
 *
 * Give it to `stubPrisma` as `user: { findUnique: anyAccount }`. A test about
 * sessions that end uses the session registry's own fakes instead
 * (`src/lib/auth/session-registry/testing/`).
 *
 * @module test/any-account
 */

/** Answers `prisma.user.findUnique` with an account of the id it is asked for. */
export async function anyAccount({
  where,
}: {
  readonly where: { readonly id: string };
}): Promise<{ readonly id: string }> {
  return { id: where.id };
}
