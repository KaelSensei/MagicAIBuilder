import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { DeckSheet } from "./DeckSheet";

const LINK_CLASS =
  "inline-flex [@media(pointer:coarse)]:min-h-11 items-center rounded-sm text-sm font-medium text-[var(--text-primary)] underline decoration-[var(--border)] underline-offset-4 transition-colors hover:decoration-[var(--text-primary)]";

const SECTION_HEADING_CLASS =
  "text-3xl leading-tight font-medium tracking-[-0.03em] text-balance text-[var(--text-primary)] md:text-[2.75rem]";

/** A destination inside the app, with the words that lead to it. */
interface CapabilityLink {
  readonly label: string;
  readonly href: string;
}

interface CapabilityProps {
  readonly title: string;
  readonly description: string;
  readonly detail: string;
  readonly links: readonly CapabilityLink[];
}

/** One thing a player does here besides building the list. */
function Capability({ title, description, detail, links }: CapabilityProps) {
  return (
    <li className="border-t border-[var(--line)] pt-5">
      <h3 className="text-lg font-medium tracking-tight text-[var(--text-primary)]">
        {title}
      </h3>
      <p className="mt-3 text-[0.9375rem] leading-6 text-pretty text-[var(--text-secondary)]">
        {description}
      </p>
      <p className="mt-3 text-[0.9375rem] leading-6 text-pretty text-[var(--text-secondary)]">
        {detail}
      </p>
      <p className="mt-5 flex flex-wrap gap-x-5 gap-y-2">
        {links.map(({ label, href }) => (
          <Link key={href} href={href} className={LINK_CLASS}>
            {label}
          </Link>
        ))}
      </p>
    </li>
  );
}

/**
 * What the product does, shown on one real deck first, then in words. Every
 * sentence names something the app does today, and every link opens it.
 *
 * @returns the deck sheet and the three capabilities around it
 */
export function Capabilities() {
  const t = useTranslations("landing");

  return (
    <section
      className="mx-auto max-w-[82rem] px-4 md:px-8"
      id="capabilities"
      aria-labelledby="capabilities-title"
    >
      <div className="grid gap-x-14 gap-y-5 pt-24 pb-12 md:grid-cols-2 md:pt-32 md:pb-16 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <h2 id="capabilities-title" className={SECTION_HEADING_CLASS}>
          {t("build.title")}
        </h2>
        <div className="max-w-[54ch] md:pt-2">
          <p className="text-base leading-7 text-pretty text-[var(--text-secondary)]">
            {t("build.description")}
          </p>
          <p className="mt-3 text-base leading-7 text-pretty text-[var(--text-secondary)]">
            {t("build.detail")}
          </p>
        </div>
      </div>
      <DeckSheet />
      <ul className="mt-20 grid gap-x-10 gap-y-14 md:mt-28 md:grid-cols-3">
        <Capability
          title={t("playtest.title")}
          description={t("playtest.description")}
          detail={t("playtest.detail")}
          links={[{ label: t("playtest.action"), href: "/builder/guest" }]}
        />
        <Capability
          title={t("collect.title")}
          description={t("collect.description")}
          detail={t("collect.detail")}
          links={[{ label: t("collect.action"), href: "/collection" }]}
        />
        <Capability
          title={t("share.title")}
          description={t("share.description")}
          detail={t("share.detail")}
          links={[
            { label: t("share.precons"), href: "/precons" },
            { label: t("share.gameChangers"), href: "/rules/game-changers" },
            { label: t("share.rules"), href: "/rules/comprehensive" },
          ]}
        />
      </ul>
    </section>
  );
}
