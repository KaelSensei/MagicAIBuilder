/**
 * The leaked passwords the site carries, for when the service does not answer
 * (I-61 requirement 5.3; OWASP ASVS 5.0, 6.2.4).
 *
 * Identity context, infrastructure, server only: half a megabyte, loaded the
 * first time it is needed. `common-passwords.json` holds the 10,000 most common
 * passwords, for sign-ins with one from before the 12-character rule, and those
 * of at least 12 characters among the million most common, for new ones.
 *
 * They come from Pwdb-Public, counted over a billion leaked credentials in
 * 2020, under the MIT licence (`common-passwords.LICENSE.txt`).
 * `pnpm passwords:common` writes the file again from a pinned version.
 *
 * @module auth/leaked-passwords/common-passwords
 */
import "server-only";
import type { LeakedPasswords } from "./leaked-passwords";

let loaded: Promise<ReadonlySet<string>> | undefined;

async function load(): Promise<ReadonlySet<string>> {
  const { default: file } = await import("./common-passwords.json");
  return new Set(file.passwords.split("\n"));
}

/** Reads the file once, however many ask for it. */
function list(): Promise<ReadonlySet<string>> {
  loaded ??= load();
  return loaded;
}

/** The list. */
export const commonPasswords: LeakedPasswords = {
  includes: async (password) => (await list()).has(password),
};
