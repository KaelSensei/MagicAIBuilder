/**
 * The blocks a help article is written with (I-64 requirement 1): paragraphs,
 * steps, lists, named entries and lines to paste.
 *
 * Site context, ui; no state, rendered on the server.
 *
 * @module components/help/HelpText
 */
import { BODY_CLASS, Part } from "@/components/methods/MethodLayout";
import { Link } from "@/i18n/navigation";
import type {
  LocalizedBlock,
  LocalizedText,
  Segment,
} from "@/lib/help/article";

/**
 * A link inside a sentence. It stays inline, so it is as high as the line it
 * stands in, which WCAG 2.2 SC 2.5.8 allows.
 */
const INLINE_LINK_CLASS =
  "text-[var(--text-primary)] underline decoration-[var(--border)] underline-offset-4";

function TextSegment({ segment }: { readonly segment: Segment }) {
  switch (segment.kind) {
    case "text":
      return segment.text;
    case "label":
      return <strong className="font-semibold">{segment.text}</strong>;
    case "link":
      return (
        <Link href={segment.path} className={INLINE_LINK_CLASS}>
          {segment.text}
        </Link>
      );
    default: {
      const exhaustive: never = segment;
      return exhaustive;
    }
  }
}

/** The words of a text, to tell it from its neighbours in a list. */
function wordsOf(text: LocalizedText): string {
  return text.map((segment) => segment.text).join("");
}

/** A sentence, with its links and the names of the controls it speaks of. */
function HelpText({ text }: { readonly text: LocalizedText }) {
  return text.map((segment, index) => (
    <TextSegment key={`${index}-${segment.text}`} segment={segment} />
  ));
}

/** One block of an article. */
export function HelpBlock({ block }: { readonly block: LocalizedBlock }) {
  switch (block.kind) {
    case "paragraph":
      return (
        <p className={BODY_CLASS}>
          <HelpText text={block.text} />
        </p>
      );
    case "steps":
    case "list": {
      const List = block.kind === "steps" ? "ol" : "ul";
      return (
        <List
          className={`${BODY_CLASS} flex flex-col gap-2 pl-5 ${block.kind === "steps" ? "list-decimal" : "list-disc"}`}
        >
          {block.items.map((item) => (
            <li key={wordsOf(item)}>
              <HelpText text={item} />
            </li>
          ))}
        </List>
      );
    }
    case "entries":
      return (
        <dl className="flex flex-col gap-4">
          {block.entries.map(({ name, text }) => (
            <Part key={name} label={name}>
              <HelpText text={text} />
            </Part>
          ))}
        </dl>
      );
    case "sample":
      return (
        <pre className="max-w-[64ch] rounded-[var(--lumen-radius-md)] border border-[var(--line)] bg-[var(--surface)] px-4 py-3 text-sm leading-6 break-words whitespace-pre-wrap">
          {block.lines}
        </pre>
      );
    default: {
      const exhaustive: never = block;
      return exhaustive;
    }
  }
}
