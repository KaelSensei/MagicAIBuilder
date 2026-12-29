/**
 * The app's message catalogs for the served locales, assembled the way `src/i18n/request.ts` hands
 * them to next-intl, for tests that render translated components.
 *
 * Part of the shared test kit; `render-with-intl.tsx` and `render.tsx` read it. Using the real
 * catalogs rather than stubs means a test breaks when a key is removed or renamed. Every namespace
 * is loaded, `auth` included, so a test never needs a second provider to add one.
 *
 * @module test/intl-catalogs
 */
import type { AbstractIntlMessages } from "next-intl";
import enApi from "@/messages/en/api.json";
import enAuth from "@/messages/en/auth.json";
import enBuilder from "@/messages/en/builder.json";
import enCard from "@/messages/en/card.json";
import enCollection from "@/messages/en/collection.json";
import enCommanderRules from "@/messages/en/commander-rules.json";
import enCommon from "@/messages/en/common.json";
import enDataAsOf from "@/messages/en/data-as-of.json";
import enDeck from "@/messages/en/deck.json";
import enDialogs from "@/messages/en/dialogs.json";
import enInstall from "@/messages/en/install.json";
import enGlossary from "@/messages/en/glossary.json";
import enHelp from "@/messages/en/help.json";
import enLanding from "@/messages/en/landing.json";
import enMetadata from "@/messages/en/metadata.json";
import enMethods from "@/messages/en/methods.json";
import enOffline from "@/messages/en/offline.json";
import enOnboarding from "@/messages/en/onboarding.json";
import enPlaytestEvidence from "@/messages/en/playtest-evidence.json";
import enPlaytest from "@/messages/en/playtest.json";
import enProfile from "@/messages/en/profile.json";
import enPrecon from "@/messages/en/precon.json";
import enProblemReport from "@/messages/en/problem-report.json";
import enRules from "@/messages/en/rules.json";
import enRuleZero from "@/messages/en/rule-zero.json";
import enSearch from "@/messages/en/search.json";
import enSettings from "@/messages/en/settings.json";
import enProjects from "@/messages/en/projects.json";
import enStats from "@/messages/en/stats.json";
import enWhatsNew from "@/messages/en/whats-new.json";
import frApi from "@/messages/fr/api.json";
import frAuth from "@/messages/fr/auth.json";
import frBuilder from "@/messages/fr/builder.json";
import frCard from "@/messages/fr/card.json";
import frCollection from "@/messages/fr/collection.json";
import frCommanderRules from "@/messages/fr/commander-rules.json";
import frCommon from "@/messages/fr/common.json";
import frDataAsOf from "@/messages/fr/data-as-of.json";
import frDeck from "@/messages/fr/deck.json";
import frDialogs from "@/messages/fr/dialogs.json";
import frInstall from "@/messages/fr/install.json";
import frGlossary from "@/messages/fr/glossary.json";
import frHelp from "@/messages/fr/help.json";
import frLanding from "@/messages/fr/landing.json";
import frMetadata from "@/messages/fr/metadata.json";
import frMethods from "@/messages/fr/methods.json";
import frOffline from "@/messages/fr/offline.json";
import frOnboarding from "@/messages/fr/onboarding.json";
import frPlaytestEvidence from "@/messages/fr/playtest-evidence.json";
import frPlaytest from "@/messages/fr/playtest.json";
import frProfile from "@/messages/fr/profile.json";
import frPrecon from "@/messages/fr/precon.json";
import frProblemReport from "@/messages/fr/problem-report.json";
import frRules from "@/messages/fr/rules.json";
import frRuleZero from "@/messages/fr/rule-zero.json";
import frSearch from "@/messages/fr/search.json";
import frSettings from "@/messages/fr/settings.json";
import frProjects from "@/messages/fr/projects.json";
import frStats from "@/messages/fr/stats.json";
import frWhatsNew from "@/messages/fr/whats-new.json";

/**
 * The locales a test can render under: the two `src/i18n/routing.ts` serves
 * (`SUPPORTED_LOCALES`). The dormant catalogs are kept at key parity with `en` but never routed.
 */
export type TestLocale = "en" | "fr";

const CATALOGS: Readonly<Record<TestLocale, AbstractIntlMessages>> = {
  en: {
    common: enCommon,
    card: enCard,
    auth: enAuth,
    builder: enBuilder,
    deck: enDeck,
    dataAsOf: enDataAsOf,
    glossary: enGlossary,
    help: enHelp,
    landing: enLanding,
    onboarding: enOnboarding,
    search: enSearch,
    rules: enRules,
    ruleZero: enRuleZero,
    collection: enCollection,
    profile: enProfile,
    precon: enPrecon,
    problemReport: enProblemReport,
    playtest: enPlaytest,
    playtestEvidence: enPlaytestEvidence,
    commanderRules: enCommanderRules,
    settings: enSettings,
    projects: enProjects,
    stats: enStats,
    metadata: enMetadata,
    methods: enMethods,
    api: enApi,
    install: enInstall,
    offline: enOffline,
    dialogs: enDialogs,
    whatsNew: enWhatsNew,
  },
  fr: {
    common: frCommon,
    card: frCard,
    auth: frAuth,
    builder: frBuilder,
    deck: frDeck,
    dataAsOf: frDataAsOf,
    glossary: frGlossary,
    help: frHelp,
    landing: frLanding,
    onboarding: frOnboarding,
    search: frSearch,
    rules: frRules,
    ruleZero: frRuleZero,
    collection: frCollection,
    profile: frProfile,
    precon: frPrecon,
    problemReport: frProblemReport,
    playtest: frPlaytest,
    playtestEvidence: frPlaytestEvidence,
    commanderRules: frCommanderRules,
    settings: frSettings,
    projects: frProjects,
    stats: frStats,
    metadata: frMetadata,
    methods: frMethods,
    api: frApi,
    install: frInstall,
    offline: frOffline,
    dialogs: frDialogs,
    whatsNew: frWhatsNew,
  },
};

/**
 * Every namespace of one locale's catalog, keyed as `src/i18n/request.ts` keys them
 * (`playtest-evidence.json` is `playtestEvidence`, `commander-rules.json` is `commanderRules`).
 *
 * @param locale - a served locale
 * @returns the messages to hand to `NextIntlClientProvider`; shared, so never mutate them
 */
export function testMessages(locale: TestLocale): AbstractIntlMessages {
  return CATALOGS[locale];
}
