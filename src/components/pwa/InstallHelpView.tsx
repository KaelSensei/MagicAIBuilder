/**
 * The install help (I-40 slice 3, requirement 2.5): how to install the app on
 * each platform, as numbered text steps a screen reader lists, with no image.
 *
 * The help never prompts. It has no button, stores nothing and listens for no
 * install event, so no banner can appear and no dismissed hint can come back;
 * `src/lib/pwa/no-install-prompt.test.ts` guards the whole of `src/`.
 * Installing stays optional (requirement 1.7), and the page says so.
 *
 * Each step names the browser's controls in the browser's own words, in
 * English and in French, read on 2026-12-04 (the `install` catalogue):
 * - Safari: Apple, "Turn a website into an app in Safari on iPhone"
 *   https://support.apple.com/guide/iphone/use-web-apps-iphea86e5236/ios
 *   (French: https://support.apple.com/fr-fr/guide/iphone/iphea86e5236/ios),
 *   and its iPad page
 *   https://support.apple.com/guide/ipad/open-as-web-app-ipad8f1f7a29/ipados
 *   (French: https://support.apple.com/fr-fr/guide/ipad/ipad8f1f7a29/ipados),
 *   for iOS and iPadOS 26 and 27. The pages show no date.
 * - Chrome: Google, "Use web apps", Android and Computer tabs,
 *   https://support.google.com/chrome/answer/9658361 (hl=en, hl=fr). No date
 *   shown.
 * - Edge: Microsoft, "Use Progressive Web Apps (PWAs) in Microsoft Edge",
 *   https://learn.microsoft.com/en-us/microsoft-edge/progressive-web-apps/ux,
 *   updated 2026-09-02, and its French page (fr-fr), updated 2026-10-14.
 *
 * @module components/pwa/InstallHelpView
 */
"use client";

import { useId, useSyncExternalStore } from "react";
import { useTranslations } from "next-intl";
import {
  isInstalledDisplay,
  isInstalledDisplayOnServer,
  subscribeToInstalledDisplay,
} from "@/lib/pwa/installed-display";

/** One platform's guide: its entry under `install.guides` and its steps, in order. */
interface InstallGuide {
  readonly id: "safari" | "chromeAndroid" | "chromeComputer" | "edgeComputer";
  readonly steps: readonly string[];
}

/** The platforms the help covers, in the order a phone reader meets them first. */
const INSTALL_GUIDES: readonly InstallGuide[] = [
  { id: "safari", steps: ["open", "share", "addToHomeScreen", "openAsWebApp"] },
  { id: "chromeAndroid", steps: ["open", "menu", "install"] },
  { id: "chromeComputer", steps: ["open", "install", "confirm"] },
  { id: "edgeComputer", steps: ["open", "appAvailable", "install"] },
];

const SECTION_CLASS =
  "flex flex-col gap-3 rounded-[var(--lumen-radius-xl)] border border-[var(--line)] p-4";
const SECTION_TITLE_CLASS = "text-lg font-semibold";

/**
 * One platform's numbered steps, labelled by its heading so a screen reader
 * lists it as a region.
 *
 * @param props.guide - the platform and its steps
 */
function InstallGuideSection({ guide }: { readonly guide: InstallGuide }) {
  const t = useTranslations("install.guides");
  const headingId = useId();

  return (
    <section aria-labelledby={headingId} className={SECTION_CLASS}>
      <h2 id={headingId} className={SECTION_TITLE_CLASS}>
        {t(`${guide.id}.title`)}
      </h2>
      <ol className="flex list-decimal flex-col gap-2 pl-6">
        {guide.steps.map((step) => (
          <li key={step}>{t(`${guide.id}.steps.${step}`)}</li>
        ))}
      </ol>
    </section>
  );
}

/** What to do when the browser shows none of the steps above. */
function NoInstallSection() {
  const t = useTranslations("install.noInstall");
  const headingId = useId();

  return (
    <section aria-labelledby={headingId} className={SECTION_CLASS}>
      <h2 id={headingId} className={SECTION_TITLE_CLASS}>
        {t("title")}
      </h2>
      <p>{t("otherBrowser")}</p>
      <p>{t("keepTab")}</p>
    </section>
  );
}

/**
 * The help a visitor reads at `/install`, signed in or not.
 *
 * In the installed app's own window it also says the app is installed
 * already. The server renders the browser-tab version, so the page stays
 * static.
 */
export function InstallHelpView() {
  const t = useTranslations("install");
  const installed = useSyncExternalStore(
    subscribeToInstalledDisplay,
    isInstalledDisplay,
    isInstalledDisplayOnServer
  );

  return (
    <main
      id="main-content"
      className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 py-8"
    >
      <h1 className="text-2xl font-bold text-[var(--text-primary)]">
        {t("title")}
      </h1>
      <div className="flex flex-col gap-2 text-[var(--text-secondary)]">
        <p>{t("intro")}</p>
        <p>{t("optional")}</p>
      </div>
      {installed ? (
        <p className="font-medium text-[var(--text-primary)]">
          {t("installed")}
        </p>
      ) : null}
      {INSTALL_GUIDES.map((guide) => (
        <InstallGuideSection key={guide.id} guide={guide} />
      ))}
      <NoInstallSection />
    </main>
  );
}
