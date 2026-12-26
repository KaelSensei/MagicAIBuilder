/**
 * The methods page at `/methods`: each figure of the site at its own anchor,
 * then the corpus, the versions and the line to cite (I-34 requirement 6).
 *
 * Site context, ui. It holds no state, so it renders on the server and its
 * texts add nothing to the page's JavaScript.
 * Not responsible for: the texts, in `src/content/methods/methods.ts`.
 *
 * @module components/methods/MethodsView
 */
import { useTranslations } from "next-intl";
import type { LocalizedMethods } from "@/lib/methods/method";
import { BODY_CLASS, LINK_CLASS, Part } from "./MethodLayout";
import {
  CitationSection,
  CorpusSection,
  VersionsSection,
} from "./MethodsAppendix";
import { MethodSection } from "./MethodSection";

/**
 * Everything the methods page says.
 *
 * @param content - in the reader's language
 * @param url - the page's public address, which a citation names
 */
export function MethodsView({
  content,
  url,
}: {
  readonly content: LocalizedMethods;
  readonly url: string;
}) {
  const t = useTranslations("methods");
  const { methods, evidence, corpus, versions } = content;
  const [current] = versions;
  const contents = [
    ...methods.map(({ id, name }) => ({ id, name })),
    { id: "corpus", name: t("corpus.title") },
    { id: "versions", name: t("versions.title") },
    { id: "cite", name: t("cite.title") },
  ];

  return (
    <main
      id="main-content"
      className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-8 px-4 pt-10 pb-20 sm:px-8"
    >
      <div className="flex flex-col gap-3">
        <h1 className="text-[28px] leading-9 font-semibold tracking-tight">
          {t("title")}
        </h1>
        <p className={`${BODY_CLASS} text-[var(--text-secondary)]`}>
          {t("intro")}
        </p>
      </div>
      <nav aria-label={t("contents")}>
        <ul className="grid gap-x-8 gap-y-1 text-sm sm:grid-cols-2">
          {contents.map(({ id, name }) => (
            <li key={id}>
              <a href={`#${id}`} className={LINK_CLASS}>
                {name}
              </a>
            </li>
          ))}
        </ul>
      </nav>
      <div className="flex flex-col gap-3">
        <p className={BODY_CLASS}>{t("evidenceIntro")}</p>
        <dl className="flex flex-col gap-3">
          {evidence.map(({ label, meaning }) => (
            <Part key={label} label={t(`evidence.${label}`)}>
              {meaning}
            </Part>
          ))}
        </dl>
      </div>
      {methods.map((method) => (
        <MethodSection key={method.id} method={method} />
      ))}
      <CorpusSection corpus={corpus} />
      <VersionsSection versions={versions} />
      <CitationSection current={current} url={url} />
    </main>
  );
}
