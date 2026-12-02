/**
 * The installable web app manifest (I-40 slice 1).
 *
 * No service worker ships with it. Installing is optional: every feature
 * still works in a browser tab. Each served locale has its own manifest, at
 * its own address, so a French visitor installs an app named, described and
 * with shortcuts in French. "New deck" opens the deck library, because
 * creating a deck is a button on that page, not an address.
 *
 * The text comes from the locale's catalogue (`metadata.manifest`, ADR 0008);
 * this module owns the addresses, colours and icons.
 *
 * Colours are the Lumen tokens in `src/styles/globals.css`: accent `#7c3aed`
 * in both themes, and the dark background `#1b1628` behind the launch screen.
 *
 * @module pwa/web-app-manifest
 */
import type { SupportedLocale } from "@/i18n/routing";
import { localePath } from "@/lib/seo/alternates";

/** The install text of one locale, from `metadata.manifest` in its catalogue. */
export interface InstallCopy {
  /** The app's name under its icon and in the task switcher. */
  readonly name: string;
  /** The name a launcher shows when the full name does not fit. */
  readonly shortName: string;
  readonly description: string;
  readonly shortcuts: {
    readonly library: string;
    readonly newDeck: string;
    readonly collection: string;
  };
}

/** One home-screen shortcut. */
export interface InstallShortcut {
  readonly name: string;
  /** The deck library holds New deck, so that shortcut and the library share its address. */
  readonly url: string;
}

/** One PNG icon. */
export interface InstallIcon {
  readonly src: string;
  readonly sizes: "192x192" | "512x512" | "180x180";
  readonly type: "image/png";
  readonly purpose: "any" | "maskable";
}

/** The manifest a browser installs. */
export interface WebAppManifest {
  readonly name: string;
  readonly short_name: string;
  readonly description: string;
  /** The same in every locale, so installing from `/` or `/fr` is one app. */
  readonly id: "/";
  readonly scope: "/";
  readonly display: "standalone";
  readonly start_url: string;
  readonly lang: SupportedLocale;
  readonly theme_color: "#7c3aed";
  readonly background_color: "#1b1628";
  readonly icons: readonly InstallIcon[];
  readonly shortcuts: readonly InstallShortcut[];
}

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
 * Where a locale's manifest is served: `/manifest.webmanifest` for English,
 * `/{locale}/manifest.webmanifest` for the others, the same prefix rule as
 * the pages. The dot keeps the path out of the middleware's matcher.
 *
 * @param locale - a served locale
 * @returns the root-relative address the page's `<link rel="manifest">` names
 */
export function manifestPathFor(locale: SupportedLocale): string {
  return localePath(locale, "/manifest.webmanifest");
}

/**
 * Build the manifest for one served locale.
 *
 * @param locale - the served locale; its home and shortcuts carry its prefix
 * @param copy - that locale's install text, read from its catalogue
 * @returns the manifest
 */
export function buildWebAppManifest(
  locale: SupportedLocale,
  copy: InstallCopy
): WebAppManifest {
  return {
    name: copy.name,
    short_name: copy.shortName,
    description: copy.description,
    id: "/",
    scope: "/",
    display: "standalone",
    start_url: localePath(locale, "/"),
    lang: locale,
    theme_color: "#7c3aed",
    background_color: "#1b1628",
    icons: ICONS,
    shortcuts: [
      { name: copy.shortcuts.library, url: localePath(locale, "/decks") },
      { name: copy.shortcuts.newDeck, url: localePath(locale, "/decks") },
      {
        name: copy.shortcuts.collection,
        url: localePath(locale, "/collection"),
      },
    ],
  };
}
