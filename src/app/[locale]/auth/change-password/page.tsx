import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { LeakedPasswordChange } from "@/components/auth/LeakedPasswordChange";
import { redirect } from "@/i18n/navigation";
import { sanitizeCallbackUrl } from "@/lib/auth/callback-url";
import { readCurrentSession } from "@/lib/auth/session-registry/current-session";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("auth.changePassword");
  return { title: t("title"), robots: { index: false, follow: false } };
}

interface ChangePasswordPageProps {
  readonly searchParams: Promise<{
    readonly callbackUrl?: string | readonly string[];
  }>;
}

/**
 * Where the middleware sends a player who signed in with a leaked password, from
 * any page, until the password is another one (I-61 requirement 5.4).
 *
 * The middleware knows only what the cookie says. The database may already know
 * of a change, made here or on another device: the page then lets them go on.
 */
export default async function ChangePasswordPage({
  searchParams,
}: ChangePasswordPageProps) {
  const current = await readCurrentSession();
  switch (current.kind) {
    case "guest":
    case "ended":
      return redirect({ href: "/auth/signin", locale: await getLocale() });
    case "unknown":
      throw current.cause;
    case "password-change-due":
    case "signed-in": {
      const { callbackUrl } = await searchParams;
      return (
        <LeakedPasswordChange
          email={current.user.email}
          isDue={current.kind === "password-change-due"}
          callbackUrl={sanitizeCallbackUrl(
            typeof callbackUrl === "string" ? callbackUrl : null
          )}
        />
      );
    }
    default: {
      const unhandled: never = current;
      return unhandled;
    }
  }
}
