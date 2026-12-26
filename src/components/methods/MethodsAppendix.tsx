/**
 * What the methods page says after its figures: where the data comes from, the
 * versions of the methods and the line to cite (I-34 requirements 6.2 to 6.4).
 *
 * Site context, ui; no state, rendered on the server.
 *
 * @module components/methods/MethodsAppendix
 */
import { useFormatter, useTranslations } from "next-intl";
import { OutboundLink } from "@/components/ui/OutboundLink";
import type {
  LocalizedMethods,
  LocalizedMethodsVersion,
} from "@/lib/methods/method";
import { BODY_CLASS, LINK_CLASS, Section } from "./MethodLayout";

/** A day of the change log, in the reader's language. */
function useVersionDate(): (date: string) => string {
  const format = useFormatter();
  return (date) =>
    format.dateTime(new Date(date), { dateStyle: "long", timeZone: "UTC" });
}

/** Where the data behind the figures comes from. */
export function CorpusSection({
  corpus,
}: {
  readonly corpus: LocalizedMethods["corpus"];
}) {
  const t = useTranslations("methods");

  return (
    <Section id="corpus" title={t("corpus.title")}>
      {corpus.paragraphs.map((paragraph) => (
        <p key={paragraph} className={BODY_CLASS}>
          {paragraph}
        </p>
      ))}
      <p className={BODY_CLASS}>{t("corpus.suppliers")}</p>
      <dl className="flex flex-col gap-2">
        {corpus.suppliers.map(({ name, url: address, supplies }) => (
          <div
            key={name}
            className="flex flex-col sm:grid sm:grid-cols-[10rem_minmax(0,1fr)] sm:items-center sm:gap-4"
          >
            <dt className="text-sm">
              <OutboundLink href={address} className={LINK_CLASS}>
                {name}
              </OutboundLink>
            </dt>
            <dd className={BODY_CLASS}>{supplies}</dd>
          </div>
        ))}
      </dl>
    </Section>
  );
}

/** Every version of the methods, the one in force first. */
export function VersionsSection({
  versions,
}: {
  readonly versions: LocalizedMethods["versions"];
}) {
  const t = useTranslations("methods");
  const dateOf = useVersionDate();

  return (
    <Section id="versions" title={t("versions.title")}>
      <ul className="flex flex-col gap-3">
        {versions.map(({ version, date, changes }) => (
          <li key={version} className={BODY_CLASS}>
            <p className="font-medium">
              {t("versions.item", { version, date: dateOf(date) })}
            </p>
            <p>{changes}</p>
          </li>
        ))}
      </ul>
    </Section>
  );
}

/**
 * The line to copy when citing the page.
 *
 * @param current - the version in force
 * @param url - the page's public address
 */
export function CitationSection({
  current,
  url,
}: {
  readonly current: LocalizedMethodsVersion;
  readonly url: string;
}) {
  const t = useTranslations("methods");
  const dateOf = useVersionDate();

  return (
    <Section id="cite" title={t("cite.title")}>
      <p className={BODY_CLASS}>{t("cite.intro")}</p>
      <p
        className={`${BODY_CLASS} rounded-md border border-[var(--line)] bg-[var(--surface)] p-3 [overflow-wrap:anywhere]`}
      >
        {t("cite.line", {
          version: current.version,
          date: dateOf(current.date),
          url,
        })}
      </p>
    </Section>
  );
}
