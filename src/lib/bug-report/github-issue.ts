/**
 * The public GitHub issue that follows a problem report (I-52 requirement 3.7).
 *
 * The site never calls GitHub and holds no token. It opens GitHub's own form,
 * filled with what the moderator wrote, and keeps the number of the issue they
 * created. The repository is public, so nothing here takes a report: neither
 * the player's words nor the page or the browser can reach the address.
 *
 * Site context, pure.
 *
 * @module bug-report/github-issue
 */

const ISSUES_URL = "https://github.com/KaelSensei/MagicAIBuilder/issues";

/** An issue's address, with or without the anchor of a comment. Nine digits fit the column. */
const ISSUE_ADDRESS =
  /^https:\/\/github\.com\/KaelSensei\/MagicAIBuilder\/issues\/([1-9]\d{0,8})\/?(?:[?#]\S*)?$/i;

/** The largest issue number {@link issueNumberOf} reads. */
export const MAX_ISSUE_NUMBER = 999_999_999;

/** The longest title GitHub's form is opened with. */
export const MAX_ISSUE_TITLE_LENGTH = 120;

/**
 * GitHub answers "414 URI Too Long" past a length it does not publish
 * (https://docs.github.com/en/issues/tracking-your-work-with-issues/using-issues/creating-an-issue#creating-an-issue-from-a-url-query,
 * read 2026-12-27). 8,000 is what every HTTP server should take (RFC 9110
 * section 4.1, https://www.rfc-editor.org/rfc/rfc9110#section-4.1).
 */
const MAX_ADDRESS_LENGTH = 8000;

/** What the moderator wrote for the issue. */
export interface IssueDraft {
  readonly title: string;
  readonly summary: string;
}

/**
 * The address of GitHub's new-issue form, filled with the draft and nothing else.
 *
 * @returns null when the draft is too long for an address
 */
export function newIssueAddress({ title, summary }: IssueDraft): string | null {
  const query = new URLSearchParams({ title, body: summary });
  const address = `${ISSUES_URL}/new?${query.toString()}`;
  return address.length > MAX_ADDRESS_LENGTH ? null : address;
}

/** The address of an issue of the site's repository. */
export function issueAddress(issueNumber: number): string {
  return `${ISSUES_URL}/${issueNumber}`;
}

/**
 * The issue a pasted address names.
 *
 * @returns null for anything but an issue of the site's repository
 */
export function issueNumberOf(address: string): number | null {
  const digits = ISSUE_ADDRESS.exec(address.trim())?.[1];
  return digits === undefined ? null : Number(digits);
}
