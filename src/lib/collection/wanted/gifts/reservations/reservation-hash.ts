/**
 * What the server keeps of a secret it must know again but could not give back: a giver's key, and the
 * link a reservation was made under.
 *
 * Collection context, server only. No salt: both are random and long enough that nobody guesses one.
 *
 * @module collection/wanted/gifts/reservations/reservation-hash
 */
import { createHash } from "node:crypto";

/** @returns the SHA-256 of the secret, in hexadecimal */
export const hashOfSecret = (secret: string): string =>
  createHash("sha256").update(secret, "utf8").digest("hex");
