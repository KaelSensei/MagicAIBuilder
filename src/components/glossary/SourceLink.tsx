/**
 * One source of a definition or of a figure: a rule or a page of this site, or
 * a page of another.
 *
 * Site context, ui, shared by the glossary and the methods page. It holds no
 * state, so a page that needs no JavaScript can render it on the server.
 *
 * @module components/glossary/SourceLink
 */
import { useTranslations } from "next-intl";
import { OutboundLink } from "@/components/ui/OutboundLink";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { Link } from "@/i18n/navigation";
import type { TermLink } from "@/lib/glossary/term";
import { ruleHref } from "@/modules/rules-reference";

const LINK_CLASS = `inline-flex min-h-6 items-center ${TOUCH_MIN_HEIGHT} text-[var(--text-primary)] underline decoration-[var(--border)] underline-offset-4`;

/** The link to one source, worded in the reader's language. */
export function SourceLink({ link }: { readonly link: TermLink }) {
  const t = useTranslations("glossary");

  switch (link.kind) {
    case "rule":
      return (
        <Link href={ruleHref(link.rule)} className={LINK_CLASS}>
          {t("rule", { rule: link.rule })}
        </Link>
      );
    case "page":
      return (
        <Link href={link.path} className={LINK_CLASS}>
          {link.label}
        </Link>
      );
    case "web":
      return (
        <OutboundLink href={link.url} className={LINK_CLASS}>
          {link.label}
        </OutboundLink>
      );
    default: {
      const exhaustive: never = link;
      return exhaustive;
    }
  }
}
