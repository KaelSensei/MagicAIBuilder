import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { TwoStepForm } from "@/components/auth/TwoStepForm";
import { sanitizeCallbackUrl } from "@/lib/auth/callback-url";
import { twoStepPorts } from "@/lib/auth/two-step/two-step-ports";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("auth.twoStep");
  return { title: t("title"), robots: { index: false, follow: false } };
}

interface TwoStepPageProps {
  readonly searchParams: Promise<{
    readonly callbackUrl?: string | readonly string[];
  }>;
}

/**
 * Where a sign-in by password or Google goes on, for an account with two-step
 * sign-in on (I-61 requirement 4.4). What waits is known by a cookie the page
 * does not read: the first code says whether it is over.
 */
export default async function TwoStepPage({ searchParams }: TwoStepPageProps) {
  const { callbackUrl } = await searchParams;
  return (
    <TwoStepForm
      callbackUrl={sanitizeCallbackUrl(
        typeof callbackUrl === "string" ? callbackUrl : null
      )}
      canCheckApps={twoStepPorts.keys !== null}
    />
  );
}
