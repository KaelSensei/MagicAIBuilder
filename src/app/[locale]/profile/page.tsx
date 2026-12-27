/**
 * `/profile`: the address the account menu's "Profile" opens. It sends the
 * signed-in player on to their public page, `/u/<username>`, or to the account
 * settings when they have not chosen the username that page needs.
 *
 * The menu cannot link to the public page itself: the session does not carry
 * the username. Private, like `/settings` (`public-paths.ts` does not list it).
 */
import { redirect } from "@/i18n/navigation";
import { readViewerId } from "@/lib/auth/session-registry/current-session";
import { redirectToSignIn } from "@/lib/auth/redirect-to-sign-in";
import { readOwnUsername } from "@/lib/social/own-username";

interface Params {
  readonly params: Promise<{ locale: string }>;
}

/** Where a player chooses the username their public page is found under. */
const CHOOSE_USERNAME_PATH = "/settings/account#username";

export default async function ProfilePage({ params }: Params): Promise<never> {
  const { locale } = await params;
  const userId = await readViewerId();
  const account = userId ? await readOwnUsername(userId) : null;
  if (!account) return redirectToSignIn("/profile", locale);

  const { username } = account;
  return redirect({
    href: username ? `/u/${username}` : CHOOSE_USERNAME_PATH,
    locale,
  });
}
