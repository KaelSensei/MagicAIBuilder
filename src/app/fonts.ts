/**
 * The site's two fonts, shared by every root layout.
 *
 * The fonts are committed files, so `next build` reads them from disk instead
 * of downloading them from Google Fonts, whose malformed answers failed
 * builds (backlog row 54). Sources, licences, and how the files were cut to
 * match what Google served: `src/styles/fonts/README.md`.
 *
 * @module app/fonts
 */
import localFont from "next/font/local";

/** Geist, the interface font, first in the body font stack (`globals.css`): Latin. */
const geistSans = localFont({
  src: "../styles/fonts/geist/geist-variable-latin.woff2",
  weight: "100 900",
  variable: "--font-geist-sans",
});

/**
 * Inter, behind Geist in the body font stack, for the Cyrillic of the `ru`
 * locale, which Geist lacks. The weight range is the 300–600 the app has
 * always loaded; bolder text renders at 600, as it did.
 */
const inter = localFont({
  src: "../styles/fonts/inter/inter-variable-latin-cyrillic.woff2",
  weight: "300 600",
  variable: "--font-inter",
});

/** The classes that define both font variables. Put them on `<body>`. */
export const SITE_FONT_CLASS = `${geistSans.variable} ${inter.variable}`;
