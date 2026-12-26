/**
 * One figure on the methods page, at the anchor other pages lead to (I-34
 * requirement 6.1).
 *
 * Site context, ui; no state, rendered on the server.
 *
 * @module components/methods/MethodSection
 */
import { useTranslations } from "next-intl";
import { SourceLink } from "@/components/glossary/SourceLink";
import type { LocalizedMethod } from "@/lib/methods/method";
import { BODY_CLASS, Part, Section } from "./MethodLayout";

/** How one figure is computed, and what it does not say. */
export function MethodSection({
  method,
}: {
  readonly method: LocalizedMethod;
}) {
  const t = useTranslations("methods");

  return (
    <Section
      id={method.id}
      title={method.name}
      note={t(`evidence.${method.evidence}`)}
    >
      <p className={BODY_CLASS}>{method.definition}</p>
      <dl className="flex flex-col gap-4">
        <Part label={t("parts.counted")}>{method.counted}</Part>
        {method.outOf === null ? null : (
          <Part label={t("parts.outOf")}>{method.outOf}</Part>
        )}
        <Part label={t("parts.threshold")}>{method.threshold}</Part>
        <Part label={t("parts.limits")}>
          <ul className="flex list-disc flex-col gap-1 pl-5">
            {method.limits.map((limit) => (
              <li key={limit}>{limit}</li>
            ))}
          </ul>
        </Part>
        <Part label={t("parts.shownIn")}>{method.shownIn}</Part>
      </dl>
      {method.links.length === 0 ? null : (
        <ul
          aria-label={t("sources", { name: method.name })}
          className="flex flex-wrap gap-x-5 text-sm"
        >
          {method.links.map((link) => (
            <li key={link.kind === "rule" ? link.rule : link.label}>
              <SourceLink link={link} />
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}
