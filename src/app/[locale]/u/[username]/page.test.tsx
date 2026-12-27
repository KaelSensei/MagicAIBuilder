/**
 * The public profile page (`/u/[username]`) reads the profile in-process. No
 * HTTP server answers in this file: `fetch` refuses every connection and
 * `NEXT_PUBLIC_APP_URL` is unset, so a page that called its own API would see
 * every profile as unavailable.
 */
import type { unstable_cache } from "next/cache";
import { screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { renderWithIntl } from "@/test/render-with-intl";

const {
  mockUserFindFirst,
  mockFollowCount,
  mockFollowFindUnique,
  mockRatingFindMany,
  mockUnstableCache,
  mockAuth,
} = vi.hoisted(() => ({
  mockUserFindFirst: vi.fn(),
  mockFollowCount: vi.fn(),
  mockFollowFindUnique: vi.fn(),
  mockRatingFindMany: vi.fn(),
  mockUnstableCache: vi.fn(),
  mockAuth: vi.fn(),
}));

type UnstableCache = typeof unstable_cache;

vi.stubGlobal("fetch", () =>
  Promise.reject(new TypeError("fetch failed: ECONNREFUSED"))
);
vi.stubEnv("NEXT_PUBLIC_APP_URL", undefined);
vi.mock(import("@/lib/db/prisma"), async (importOriginal) => {
  const { stubPrisma } = await import("@/test/prisma-stub");
  const { anyAccount } = await import("@/test/any-account");
  return stubPrisma(await importOriginal(), {
    user: { findFirst: mockUserFindFirst, findUnique: anyAccount },
    userFollow: { count: mockFollowCount, findUnique: mockFollowFindUnique },
    deckRating: { findMany: mockRatingFindMany },
  });
});
// Outside a Next request there is no data cache, and `unstable_cache` would
// throw. The stand-in records the cache options and hands the read back as it
// is, so the test sees what the cache would have been asked to keep.
vi.mock(import("next/cache"), () => ({
  unstable_cache: <Read extends Parameters<UnstableCache>[0]>(
    read: Read,
    keyParts?: Parameters<UnstableCache>[1],
    options?: Parameters<UnstableCache>[2]
  ): Read => {
    mockUnstableCache(read, keyParts, options);
    return read;
  },
}));
vi.mock(import("next/navigation"), () => ({
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
}));
vi.mock("next-intl/server", () => import("@/test/server-intl"));
vi.mock(import("@/lib/auth/config"), () => ({ auth: mockAuth }));
vi.mock(import("@/components/layout/Header"), () => ({ Header: () => <></> }));
// The view's own rendering is pinned by its component tests; here it echoes
// the viewer-relative values the page hands it.
vi.mock(import("@/components/profile/PublicProfileView"), () => ({
  PublicProfileView: ({ profile, viewer }) => (
    <p
      data-testid="profile"
      data-is-following={String(profile.isFollowing)}
      data-viewer={viewer}
    >
      {profile.username}
    </p>
  ),
}));

import { PUBLIC_CONTENT_TAG } from "@/lib/community/moderation/public-cache";
import { ANONYMOUS_READ_REVALIDATE_SECONDS } from "@/lib/community/anonymous-read-cache";
import { logger } from "@/lib/logger";
import { oembedLink } from "@/lib/seo/oembed";
import {
  alternateLinkTags,
  linkPreviewTags,
  TEST_ORIGIN,
} from "@/test/link-preview-tags";
import UserProfilePage, { generateMetadata } from "./page";

/** Kael's account as Prisma returns it under the public profile allowlist. */
const KAEL_RECORD = {
  id: "user-1",
  name: "Kael Sensei",
  username: "kael",
  image: null,
  createdAt: new Date("2026-01-01T00:00:00Z"),
  decks: [
    {
      id: "deck-1",
      name: "Atraxa Superfriends",
      description: null,
      format: "commander",
      targetBracket: 3,
      commanderId: null,
      isAIGenerated: false,
      createdAt: new Date("2026-01-02T00:00:00Z"),
      updatedAt: new Date("2026-01-03T00:00:00Z"),
      cards: [],
    },
  ],
};

/** Every routed locale plus x-default, the same set on every locale's page. */
const PROFILE_LANGUAGES = {
  en: "/u/kael",
  fr: "/fr/u/kael",
  "x-default": "/u/kael",
};

function pageParams(username: string, locale = "en") {
  return { params: Promise.resolve({ locale, username }) };
}

/** Renders the page and returns the echo of what it handed the view. */
async function renderProfile(username: string): Promise<HTMLElement> {
  renderWithIntl(await UserProfilePage(pageParams(username)));
  return screen.getByTestId("profile");
}

beforeEach(() => {
  mockAuth.mockResolvedValue(null);
  mockFollowCount.mockResolvedValue(0);
  mockFollowFindUnique.mockResolvedValue(null);
  mockRatingFindMany.mockResolvedValue([]);
});

afterEach(() => {
  for (const mock of [
    mockUserFindFirst,
    mockFollowCount,
    mockFollowFindUnique,
    mockRatingFindMany,
    mockUnstableCache,
    mockAuth,
  ]) {
    mock.mockReset();
  }
  // Not `unstubAllEnvs`: the whole file runs without `NEXT_PUBLIC_APP_URL`.
  vi.stubEnv("NEXT_PUBLIC_BASE_URL", undefined);
  vi.restoreAllMocks();
});

// ─── The page reads the database in-process ───────────────────────────────────

it("renders the profile with no HTTP server and no NEXT_PUBLIC_APP_URL", async () => {
  mockUserFindFirst.mockResolvedValue(KAEL_RECORD);

  const profile = await renderProfile("kael");

  expect(profile).toHaveTextContent("kael");
});

it("tells a signed-out visitor nothing about following, and does not offer to follow", async () => {
  mockUserFindFirst.mockResolvedValue(KAEL_RECORD);

  const profile = await renderProfile("kael");

  expect(profile).toHaveAttribute("data-is-following", "false");
  expect(profile).toHaveAttribute("data-viewer", "visitor");
  expect(mockFollowFindUnique).not.toHaveBeenCalled();
});

it("tells a signed-in viewer that they follow the profile, and lets them follow", async () => {
  mockAuth.mockResolvedValue({ user: { id: "viewer-1" } });
  mockUserFindFirst.mockResolvedValue(KAEL_RECORD);
  mockFollowFindUnique.mockResolvedValue({ id: "follow-1" });

  const profile = await renderProfile("kael");

  expect(profile).toHaveAttribute("data-is-following", "true");
  expect(profile).toHaveAttribute("data-viewer", "player");
  expect(mockFollowFindUnique).toHaveBeenCalledWith(
    expect.objectContaining({
      where: {
        followerId_followingId: {
          followerId: "viewer-1",
          followingId: "user-1",
        },
      },
    })
  );
});

it("knows the owner on their own profile, and never offers them to follow themselves", async () => {
  mockAuth.mockResolvedValue({ user: { id: "user-1" } });
  mockUserFindFirst.mockResolvedValue(KAEL_RECORD);

  const profile = await renderProfile("kael");

  expect(profile).toHaveAttribute("data-is-following", "false");
  expect(profile).toHaveAttribute("data-viewer", "owner");
  expect(mockFollowFindUnique).not.toHaveBeenCalled();
});

// ─── Caching ──────────────────────────────────────────────────────────────────

it("serves a signed-out visitor from the data cache for a minute", async () => {
  mockUserFindFirst.mockResolvedValue(KAEL_RECORD);

  await renderProfile("kael");

  expect(mockUnstableCache).toHaveBeenCalledWith(
    expect.any(Function),
    ["public-profile"],
    {
      revalidate: ANONYMOUS_READ_REVALIDATE_SECONDS,
      tags: [PUBLIC_CONTENT_TAG],
    }
  );
});

it("never serves a signed-in viewer from the data cache, so follow state stays theirs", async () => {
  mockAuth.mockResolvedValue({ user: { id: "viewer-1" } });
  mockUserFindFirst.mockResolvedValue(KAEL_RECORD);

  await renderProfile("kael");

  expect(mockUnstableCache).not.toHaveBeenCalled();
});

// ─── Missing and failing profiles ─────────────────────────────────────────────

it("shows an unknown username as not found", async () => {
  mockUserFindFirst.mockResolvedValue(null);

  await expect(UserProfilePage(pageParams("nobody"))).rejects.toThrow(
    "NOT_FOUND"
  );
});

it("shows a username no account can carry as not found without asking the database", async () => {
  // Reserved characters, a space, and one character over the sign-up limit.
  for (const username of ["a#b", "bad name!", "x".repeat(51)]) {
    await expect(UserProfilePage(pageParams(username))).rejects.toThrow(
      "NOT_FOUND"
    );
  }
  expect(mockUserFindFirst).not.toHaveBeenCalled();
});

it("logs a database failure and shows a retryable error instead of a 404", async () => {
  const error = vi.spyOn(logger, "error").mockImplementation(() => undefined);
  mockUserFindFirst.mockRejectedValue(new Error("DB connection lost"));

  await expect(UserProfilePage(pageParams("kael"))).rejects.toThrow(
    "PROFILE_UNAVAILABLE"
  );
  expect(error).toHaveBeenCalledWith(
    expect.objectContaining({ message: "DB connection lost" }),
    "/u/[username]",
    { username: "kael" }
  );
});

// ─── Metadata ─────────────────────────────────────────────────────────────────

it("keeps a profile with no public deck out of search results", async () => {
  // The page still renders for visitors; only crawlers are told not to index
  // an empty profile (I-34 spec §4.5). The sitemap leaves it out too.
  mockUserFindFirst.mockResolvedValue({ ...KAEL_RECORD, decks: [] });

  const metadata = await generateMetadata(pageParams("kael"));

  expect(metadata.robots).toEqual({ index: false });
});

it("leaves a profile with a public deck open to search engines", async () => {
  mockUserFindFirst.mockResolvedValue(KAEL_RECORD);

  const metadata = await generateMetadata(pageParams("kael"));

  expect(metadata.robots).toBeUndefined();
});

it("keeps an unavailable profile from producing a not-found metadata title", async () => {
  vi.spyOn(logger, "error").mockImplementation(() => undefined);
  mockUserFindFirst.mockRejectedValue(new Error("DB connection lost"));

  const metadata = await generateMetadata(pageParams("kael"));

  expect(metadata.title).toBe("Profile unavailable");
});

/**
 * The tags a chat app reads, after Next merged the page into the layout (I-46
 * requirement 2.1). A profile has no image of its own, so it shows the site's.
 */
it.each([
  {
    locale: "en",
    url: "https://site.example/u/kael",
    description: "Kael Sensei's public Commander decks on MagicAIBuilder.",
    alt: "MagicAIBuilder: Commander Deck Builder",
  },
  {
    locale: "fr",
    url: "https://site.example/fr/u/kael",
    description:
      "Les decks Commander publics de Kael Sensei sur MagicAIBuilder.",
    alt: "MagicAIBuilder : créateur de decks Commander",
  },
])(
  "serves a chat app every preview tag of a profile in $locale",
  async ({ locale, url, description, alt }) => {
    mockUserFindFirst.mockResolvedValue(KAEL_RECORD);

    const tags = await linkPreviewTags(
      await generateMetadata(pageParams("kael", locale))
    );

    const image = "https://site.example/og-image.png";
    expect(tags).toEqual([
      ["og:title", "Kael Sensei"],
      ["og:description", description],
      ["og:url", url],
      ["og:site_name", "MagicAIBuilder"],
      ["og:image", image],
      ["og:image:width", "1200"],
      ["og:image:height", "630"],
      ["og:image:alt", alt],
      ["og:type", "website"],
      ["twitter:card", "summary_large_image"],
      ["twitter:title", "Kael Sensei"],
      ["twitter:description", description],
      ["twitter:image", image],
      ["twitter:image:width", "1200"],
      ["twitter:image:height", "630"],
      ["twitter:image:alt", alt],
    ]);
  }
);

/**
 * A chat app that reads oEmbed finds the endpoint here (I-46 requirement 2.7),
 * beside the page's canonical and hreflang links.
 */
it.each([
  {
    locale: "en",
    canonical: "https://site.example/u/kael",
    oembed:
      "https://site.example/oembed?url=https%3A%2F%2Fsite.example%2Fu%2Fkael&format=json",
  },
  {
    locale: "fr",
    canonical: "https://site.example/fr/u/kael",
    oembed:
      "https://site.example/oembed?url=https%3A%2F%2Fsite.example%2Ffr%2Fu%2Fkael&format=json",
  },
])(
  "links a profile's oEmbed beside its canonical and hreflang links in $locale",
  async ({ locale, canonical, oembed }) => {
    vi.stubEnv("NEXT_PUBLIC_BASE_URL", TEST_ORIGIN);
    mockUserFindFirst.mockResolvedValue(KAEL_RECORD);

    const links = await alternateLinkTags(
      await generateMetadata(pageParams("kael", locale))
    );

    expect(links).toEqual([
      ["canonical", "", canonical],
      ["alternate", "en", "https://site.example/u/kael"],
      ["alternate", "fr", "https://site.example/fr/u/kael"],
      ["alternate", "x-default", "https://site.example/u/kael"],
      ["alternate", "application/json+oembed", oembed],
    ]);
  }
);

/**
 * The lookup ignores letter case, so `/u/KAEL` opens kael's profile; its links
 * name the one address search engines and chat apps should keep.
 */
it("names the stored username, not the typed one, when a profile is opened under another letter case", async () => {
  vi.stubEnv("NEXT_PUBLIC_BASE_URL", TEST_ORIGIN);
  mockUserFindFirst.mockResolvedValue(KAEL_RECORD);

  const metadata = await generateMetadata(pageParams("KAEL"));

  expect(await alternateLinkTags(metadata)).toEqual([
    ["canonical", "", "https://site.example/u/kael"],
    ["alternate", "en", "https://site.example/u/kael"],
    ["alternate", "fr", "https://site.example/fr/u/kael"],
    ["alternate", "x-default", "https://site.example/u/kael"],
    [
      "alternate",
      "application/json+oembed",
      "https://site.example/oembed?url=https%3A%2F%2Fsite.example%2Fu%2Fkael&format=json",
    ],
  ]);
  expect(await linkPreviewTags(metadata)).toContainEqual([
    "og:url",
    "https://site.example/u/kael",
  ]);
});

it("serves the site's own preview for a username nobody has", async () => {
  mockUserFindFirst.mockResolvedValue(null);

  const metadata = await generateMetadata(pageParams("nobody"));

  expect(await linkPreviewTags(metadata)).toEqual(await linkPreviewTags({}));
});

it("describes a profile in English, canonical at its unprefixed URL", async () => {
  mockUserFindFirst.mockResolvedValue(KAEL_RECORD);

  const metadata = await generateMetadata(pageParams("kael"));

  expect(metadata).toEqual({
    title: "Kael Sensei",
    description: "Kael Sensei's public Commander decks on MagicAIBuilder.",
    alternates: {
      canonical: "/u/kael",
      languages: PROFILE_LANGUAGES,
      types: oembedLink("/u/kael"),
    },
    openGraph: expect.anything(),
    twitter: expect.anything(),
  });
});

it("describes a profile in French under /fr, canonical at its own French URL", async () => {
  mockUserFindFirst.mockResolvedValue(KAEL_RECORD);

  const metadata = await generateMetadata(pageParams("kael", "fr"));

  expect(metadata).toEqual({
    title: "Kael Sensei",
    description:
      "Les decks Commander publics de Kael Sensei sur MagicAIBuilder.",
    alternates: {
      canonical: "/fr/u/kael",
      languages: PROFILE_LANGUAGES,
      types: oembedLink("/fr/u/kael"),
    },
    openGraph: expect.anything(),
    twitter: expect.anything(),
  });
});

it("titles a missing or unavailable profile in French under /fr", async () => {
  vi.spyOn(logger, "error").mockImplementation(() => undefined);
  mockUserFindFirst.mockResolvedValueOnce(null);
  const missing = await generateMetadata(pageParams("nobody", "fr"));

  mockUserFindFirst.mockRejectedValueOnce(new Error("DB connection lost"));
  const unavailable = await generateMetadata(pageParams("kael", "fr"));

  expect(missing.title).toBe("Profil introuvable");
  expect(unavailable.title).toBe("Profil indisponible");
});

it("previews a player whose name is only spaces under their username", async () => {
  mockUserFindFirst.mockResolvedValue({ ...KAEL_RECORD, name: "   " });

  const metadata = await generateMetadata(pageParams("kael"));

  expect(metadata.openGraph?.title).toBe("kael");
  expect(metadata.twitter?.title).toBe("kael");
});
