/**
 * The installable web app manifest (I-40 slice 1).
 *
 * No service worker ships with it. Installing is optional: every feature
 * still works in a browser tab. Shortcut labels exist for the two locales
 * the product serves. "New deck" opens the deck library, because creating a
 * deck is a button on that page, not an address.
 *
 * Colours are the Lumen tokens in `src/styles/globals.css`: accent `#7c3aed`
 * in both themes, and the dark background `#1b1628` behind the launch screen.
 *
 * @module pwa/web-app-manifest
 */

/** A locale the install manifest is translated for. */
export type InstallLocale = "en" | "fr";

/** One home-screen shortcut. */
export interface InstallShortcut {
  readonly name: string;
  /** The deck library holds New deck, so that shortcut and the library share its address. */
  readonly url: string;
}

/** The manifest a browser installs. */
export interface WebAppManifest {
  readonly name: "MagicAIBuilder";
  readonly short_name: "MagicAI";
  readonly description: string;
  readonly id: "/";
  readonly scope: "/";
  readonly display: "standalone";
  readonly start_url: string;
  readonly lang: InstallLocale;
  readonly theme_color: "#7c3aed";
  readonly background_color: "#1b1628";
  readonly icons: readonly InstallIcon[];
  readonly shortcuts: readonly InstallShortcut[];
}

/** One PNG icon. */
export interface InstallIcon {
  readonly src: string;
  readonly sizes: "192x192" | "512x512" | "180x180";
  readonly type: "image/png";
  readonly purpose: "any" | "maskable";
}

/** A locale this manifest does not translate. */
export type UnsupportedInstallLocale = { readonly kind: "unsupported-locale" };

const INSTALL_LOCALES: readonly InstallLocale[] = ["en", "fr"];

interface ShortcutCopy {
  readonly library: string;
  readonly newDeck: string;
  readonly collection: string;
}

const SHORTCUT_COPY: Readonly<Record<InstallLocale, ShortcutCopy>> = {
  en: { library: "Deck library", newDeck: "New deck", collection: "Collection" },
  fr: {
    library: "Bibliothèque de decks",
    newDeck: "Nouveau deck",
    collection: "Collection",
  },
};

const DESCRIPTION: Readonly<Record<InstallLocale, string>> = {
  en: "Build Commander decks with a bracket you can check.",
  fr: "Construisez des decks Commander, avec un bracket que vous pouvez vérifier.",
};

const ICONS: readonly InstallIcon[] = [
  { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
  { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
  {
    src: "/icons/icon-512-maskable.png",
    sizes: "512x512",
    type: "image/png",
    purpose: "maskable",
  },
];

/**
 * Whether `locale` is English or French.
 *
 * @param locale - a locale code
 * @returns true for a shipped locale
 */
function isInstallLocale(locale: string): locale is InstallLocale {
  return INSTALL_LOCALES.some((shipped) => shipped === locale);
}

/**
 * Build the manifest for one shipped locale.
 *
 * @param locale - `en`, `fr`, or any other code
 * @returns the manifest, or `unsupported-locale` when the product does not serve that locale
 */
export function buildWebAppManifest(
  locale: string
): WebAppManifest | UnsupportedInstallLocale {
  if (!isInstallLocale(locale)) return { kind: "unsupported-locale" };
  const prefix = locale === "fr" ? "/fr" : "";
  const copy = SHORTCUT_COPY[locale];
  return {
    name: "MagicAIBuilder",
    short_name: "MagicAI",
    description: DESCRIPTION[locale],
    id: "/",
    scope: "/",
    display: "standalone",
    start_url: prefix === "" ? "/" : prefix,
    lang: locale,
    theme_color: "#7c3aed",
    background_color: "#1b1628",
    icons: ICONS,
    shortcuts: [
      { name: copy.library, url: `${prefix}/decks` },
      { name: copy.newDeck, url: `${prefix}/decks` },
      { name: copy.collection, url: `${prefix}/collection` },
    ],
  };
}
