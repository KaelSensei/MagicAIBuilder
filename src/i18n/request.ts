import { getRequestConfig } from "next-intl/server";
import { withFrenchSpaces } from "./french-spaces";
import { routing } from "./routing";

/** The locale asked for, or the default one when the site does not serve it. */
function servedLocale(requested: string | undefined) {
  return (
    routing.locales.find((served) => served === requested) ??
    routing.defaultLocale
  );
}

export default getRequestConfig(async ({ requestLocale }) => {
  const locale = servedLocale(await requestLocale);

  const common = (await import(`@/messages/${locale}/common.json`)).default;
  const auth = (await import(`@/messages/${locale}/auth.json`)).default;
  const builder = (await import(`@/messages/${locale}/builder.json`)).default;
  const deck = (await import(`@/messages/${locale}/deck.json`)).default;
  const landing = (await import(`@/messages/${locale}/landing.json`)).default;
  const glossary = (await import(`@/messages/${locale}/glossary.json`)).default;
  const help = (await import(`@/messages/${locale}/help.json`)).default;
  const methods = (await import(`@/messages/${locale}/methods.json`)).default;
  const onboarding = (await import(`@/messages/${locale}/onboarding.json`))
    .default;
  const search = (await import(`@/messages/${locale}/search.json`)).default;
  const problemReport = (
    await import(`@/messages/${locale}/problem-report.json`)
  ).default;
  const rules = (await import(`@/messages/${locale}/rules.json`)).default;
  const collection = (await import(`@/messages/${locale}/collection.json`))
    .default;
  const profile = (await import(`@/messages/${locale}/profile.json`)).default;
  const playtest = (await import(`@/messages/${locale}/playtest.json`)).default;
  const playtestEvidence = (
    await import(`@/messages/${locale}/playtest-evidence.json`)
  ).default;
  const card = (await import(`@/messages/${locale}/card.json`)).default;
  const commanderRules = (
    await import(`@/messages/${locale}/commander-rules.json`)
  ).default;
  const settings = (await import(`@/messages/${locale}/settings.json`)).default;
  const metadata = (await import(`@/messages/${locale}/metadata.json`)).default;
  const api = (await import(`@/messages/${locale}/api.json`)).default;
  const dataAsOf = (await import(`@/messages/${locale}/data-as-of.json`))
    .default;
  const ruleZero = (await import(`@/messages/${locale}/rule-zero.json`))
    .default;
  const precon = (await import(`@/messages/${locale}/precon.json`)).default;
  const projects = (await import(`@/messages/${locale}/projects.json`)).default;
  const stats = (await import(`@/messages/${locale}/stats.json`)).default;
  const install = (await import(`@/messages/${locale}/install.json`)).default;
  const offline = (await import(`@/messages/${locale}/offline.json`)).default;
  const dialogs = (await import(`@/messages/${locale}/dialogs.json`)).default;
  const whatsNew = (await import(`@/messages/${locale}/whats-new.json`))
    .default;

  const messages = {
    common,
    card,
    auth,
    builder,
    deck,
    glossary,
    help,
    landing,
    onboarding,
    search,
    rules,
    collection,
    profile,
    playtest,
    playtestEvidence,
    commanderRules,
    settings,
    metadata,
    methods,
    api,
    dataAsOf,
    ruleZero,
    precon,
    problemReport,
    projects,
    stats,
    install,
    offline,
    dialogs,
    whatsNew,
  };

  return {
    locale,
    messages: locale === "fr" ? withFrenchSpaces(messages) : messages,
  };
});
