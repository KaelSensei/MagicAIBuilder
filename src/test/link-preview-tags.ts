/**
 * The link-preview tags Next.js serves for a page, for tests that must see what
 * a chat app reads rather than what `generateMetadata` returns.
 *
 * Next merges the page's metadata into the layout's, resolves relative URLs
 * against `metadataBase`, and only then renders the tags. A test of
 * `generateMetadata` alone misses a tag the merge drops: a page's `openGraph`
 * replaces the layout's whole object. This helper runs Next's own merge and its
 * own tag components (Next 15.5.29).
 */
import Module, { createRequire } from "node:module";
import type { Metadata } from "next";
import type * as ResolveMetadata from "next/dist/lib/metadata/resolve-metadata";
import { AlternatesMetadata } from "next/dist/lib/metadata/generate/alternate";
import { IconsMetadata } from "next/dist/lib/metadata/generate/icons";
import {
  OpenGraphMetadata,
  TwitterMetadata,
} from "next/dist/lib/metadata/generate/opengraph";
import { createElement, Fragment, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { SITE_ICONS } from "@/lib/seo/social-preview";

/** The origin the stand-in layout resolves relative URLs against. */
export const TEST_ORIGIN = "https://site.example";

/** The layout's metadata, reduced to what reaches a link preview. */
const LAYOUT_METADATA: Metadata = {
  metadataBase: new URL(TEST_ORIGIN),
  icons: SITE_ICONS,
  title: { default: "Site title", template: "%s | Site" },
  description: "Site description",
  openGraph: {
    title: "Site title",
    description: "Site description",
    type: "website",
    images: [{ url: "/site.png", width: 1200, height: 630 }],
  },
};

/**
 * Next's metadata merge. It requires `server-only`, whose entry point throws
 * outside a React Server Component; Node loads it, so the Vitest alias does not
 * apply. An empty module stands in for it in Node's cache.
 */
function loadNextMerge(): typeof ResolveMetadata {
  const requireHere = createRequire(import.meta.url);
  const mergePath = requireHere.resolve(
    "next/dist/lib/metadata/resolve-metadata"
  );
  const serverOnlyPath = createRequire(mergePath).resolve("server-only");
  const emptyModule = new Module(serverOnlyPath);
  emptyModule.loaded = true;
  requireHere.cache[serverOnlyPath] = emptyModule;

  return requireHere(mergePath);
}

/** The page's metadata once Next merged it into the layout's. */
function mergeIntoLayout(page: Metadata) {
  return loadNextMerge().accumulateMetadata(
    "/",
    [
      [LAYOUT_METADATA, null],
      [page, null],
    ],
    Promise.resolve("/"),
    { trailingSlash: false, isStaticMetadataRouteFile: false }
  );
}

/** Next's tags as a browser or a crawler parses them. */
function parseTags(tags: readonly ReactNode[]): HTMLElement {
  const head = document.createElement("div");
  head.innerHTML = renderToStaticMarkup(createElement(Fragment, null, ...tags));
  return head;
}

/**
 * The `og:*` and `twitter:*` tags served for a page under a layout whose own
 * title, description and image say "Site".
 *
 * @param page What the page's `generateMetadata` returned.
 * @returns Each tag's name and content, in document order.
 */
export async function linkPreviewTags(
  page: Metadata
): Promise<readonly (readonly [name: string, content: string])[]> {
  const { openGraph, twitter } = await mergeIntoLayout(page);
  const head = parseTags([
    ...(OpenGraphMetadata({ openGraph }) ?? []),
    ...(TwitterMetadata({ twitter }) ?? []),
  ]);
  return [...head.querySelectorAll("meta")].map((tag) => [
    tag.getAttribute("property") ?? tag.name,
    tag.content,
  ]);
}

/**
 * The `<link>` tags Next renders from `icons`: the site's icons, and any other
 * link a page adds through `icons.other`, such as Discord's component embed.
 *
 * @param page What the page's `generateMetadata` returned.
 * @returns Each link's `rel`, `type` and address, in document order.
 */
export async function iconLinkTags(
  page: Metadata
): Promise<readonly (readonly [rel: string, type: string, href: string])[]> {
  const { icons } = await mergeIntoLayout(page);
  const head = parseTags([IconsMetadata({ icons }) ?? []]);
  return [...head.querySelectorAll("link")].map((link) => [
    link.rel,
    link.type,
    link.getAttribute("href") ?? "",
  ]);
}

/**
 * The `<link>` tags served for a page's canonical address and its alternates:
 * other languages, and other formats such as oEmbed.
 *
 * @param page What the page's `generateMetadata` returned.
 * @returns Each link's `rel`, its `hreflang` or `type` ("" for the canonical),
 *   and its address, in document order.
 */
export async function alternateLinkTags(
  page: Metadata
): Promise<readonly (readonly [rel: string, of: string, href: string])[]> {
  const { alternates } = await mergeIntoLayout(page);
  const head = parseTags(AlternatesMetadata({ alternates }) ?? []);
  return [...head.querySelectorAll("link")].map((link) => [
    link.rel,
    link.hreflang || link.type,
    link.href,
  ]);
}
