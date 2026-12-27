/**
 * The help articles, at `/help` (I-64 requirement 1).
 *
 * To add or change one:
 *
 * 1. Read the code of what it describes, and any official source. Leave out
 *    what neither says, and never announce what is not on the site.
 * 2. Write as a player speaks: short sentences, simple words. French says
 *    "vous", with a no-break space before ; : ! ? and inside « ». A French
 *    speaker reads the French before players do (I-64 requirement 8.1).
 * 3. Name a button, a tab or a field with `ui(key)`, never by typing its
 *    words, and list it in the article's `labels` with the words you read and
 *    the component that shows it. Name a limit of the code with `fact(name)`.
 * 4. A new article adds its slug to `src/lib/help/help-paths.ts`, one folder
 *    here with `meta.ts`, `en.ts` and, once written, `fr.ts`, and a line below.
 * 5. Run `npx vitest run src/content/help`. When it says that a label changed,
 *    read the article beside the site, correct it, then update the label's
 *    words and the day in `checkedOn`.
 *
 * @module content/help/articles
 */
import type { HelpArticle } from "@/lib/help/article";
import type { HelpSlug } from "@/lib/help/help-paths";
import { BRACKETS_AND_GAME_CHANGERS } from "./brackets-and-game-changers/meta";
import { CARDS_YOU_OWN } from "./cards-you-own/meta";
import { CHOOSE_A_PRINTING } from "./choose-a-printing/meta";
import { EXPORT_A_DECK } from "./export-a-deck/meta";
import { FREE_MULLIGAN } from "./free-mulligan/meta";
import { GETTING_STARTED } from "./getting-started/meta";
import { IMPORT_A_DECK } from "./import-a-deck/meta";
import { SHARE_A_DECK } from "./share-a-deck/meta";
import { TROUBLESHOOTING } from "./troubleshooting/meta";
import { YOUR_ACCOUNT } from "./your-account/meta";

/** Each article by its slug: one that is missing does not compile. */
const BY_SLUG: Readonly<Record<HelpSlug, HelpArticle>> = {
  "getting-started": GETTING_STARTED,
  "brackets-and-game-changers": BRACKETS_AND_GAME_CHANGERS,
  "cards-you-own": CARDS_YOU_OWN,
  "choose-a-printing": CHOOSE_A_PRINTING,
  "free-mulligan": FREE_MULLIGAN,
  "import-a-deck": IMPORT_A_DECK,
  "export-a-deck": EXPORT_A_DECK,
  "share-a-deck": SHARE_A_DECK,
  "your-account": YOUR_ACCOUNT,
  troubleshooting: TROUBLESHOOTING,
};

/** Every article, in the order an area of the index lists its own. */
export const HELP_ARTICLES: readonly HelpArticle[] = Object.values(BY_SLUG);

/** The article at an address of the help centre. */
export function helpArticle(slug: HelpSlug): HelpArticle {
  return BY_SLUG[slug];
}
