/**
 * The account's API keys, for the account archive (I-38 requirement 7).
 *
 * Identity context, pure.
 *
 * @module account-export/archive-api-keys
 */
import { z } from "zod";

/** An API key's label and dates. Its hash and display prefix stay out. */
export const archivedApiKey = z.strictObject({
  name: z.string(),
  scopes: z.array(z.string()),
  createdAt: z.iso.datetime(),
  expiresAt: z.iso.datetime().nullable(),
  revokedAt: z.iso.datetime().nullable(),
  lastUsedAt: z.iso.datetime().nullable(),
});
