"use client";
/**
 * The library search of the playtest (I-07, US-07-14-01): the player goldfishing a tutor reads
 * the library by name, picks one card or several, and puts them onto the battlefield or into the
 * hand. The destination is chosen once and both buttons follow it, so the sheet stays short on a
 * phone.
 *
 * Context: playtest, the UI. `PlaytestModal` opens it from the hand's "Search library" button
 * and dispatches the `putFromLibrary` command it answers with. A sheet from the bottom edge on a
 * phone, centred from `sm` up (I-117 requirement 5.1). Nothing is shuffled unless the player
 * presses the button that says so.
 * Not responsible for: the order and the sections (`lib/playtest/library-list.ts`), or the move
 * (`lib/playtest/engine/put-from-library.ts`).
 *
 * @module components/playtest/LibraryPicker
 */
import { useId, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useLocalizeDeckCard } from "@/components/card/LocalizedDeckTextContext";
import {
  LibrarySection,
  type ChooseCopies,
} from "@/components/playtest/LibrarySection";
import { Button } from "@/components/ui/Button";
import { DIALOG_FOOTER, DIALOG_POSITION } from "@/components/ui/dialog-layout";
import { Modal } from "@/components/ui/Modal";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { cn } from "@/components/ui/utils";
import type { DeckCard } from "@/lib/deck/types";
import { cardListText } from "@/lib/playtest/card-list-text";
import { matchingCardName } from "@/lib/playtest/card-name-search";
import type {
  LibraryFind,
  LibraryFindDestination,
} from "@/lib/playtest/engine";
import {
  cardIdsToTake,
  listLibrary,
  type ChosenCopies,
  type LibraryEntry,
} from "@/lib/playtest/library-list";

const NOTHING_CHOSEN: ChosenCopies = new Map();

interface LibraryPickerProps {
  /** The cards still in the library, in library order, which the list does not show. */
  readonly library: readonly DeckCard[];
  /** Receives the chosen cards, where they go, and whether to shuffle what is left. */
  readonly onPut: (find: LibraryFind) => void;
  readonly onClose: () => void;
}

/** The dialog; an empty library says so instead of offering a search. */
export function LibraryPicker({ library, onPut, onClose }: LibraryPickerProps) {
  const t = useTranslations("playtest.librarySearch");

  return (
    <Modal
      open
      onClose={onClose}
      title={t("title")}
      maxWidth="sm:w-[480px] sm:max-w-[90vw]"
      className={cn(
        DIALOG_POSITION,
        "mx-0 flex flex-col overflow-y-auto max-sm:rounded-b-none sm:mx-0 sm:max-h-[85vh]"
      )}
    >
      {library.length === 0 ? (
        <p className="px-5 py-8 text-center text-sm text-[var(--text-secondary)] max-sm:safe-pb-4">
          {t("empty")}
        </p>
      ) : (
        <LibraryChooser library={library} onPut={onPut} />
      )}
    </Modal>
  );
}

/** The search, the two sections and the actions, for a library with cards in it. */
function LibraryChooser({
  library,
  onPut,
}: Pick<LibraryPickerProps, "library" | "onPut">) {
  const t = useTranslations("playtest.librarySearch");
  const locale = useLocale();
  const localize = useLocalizeDeckCard();
  const searchId = useId();
  const [query, setQuery] = useState("");
  const [chosen, setChosen] = useState(NOTHING_CHOSEN);

  const { basicLandTypes, otherCards } = useMemo(
    () =>
      listLibrary(library, { nameOf: (card) => localize(card).name, locale }),
    [library, localize, locale]
  );
  const entries = useMemo(
    () => [...basicLandTypes, ...otherCards],
    [basicLandTypes, otherCards]
  );
  const lands = matchingCardName(basicLandTypes, query);
  const others = matchingCardName(otherCards, query);

  const chooseCopies: ChooseCopies = (cardName, count) =>
    setChosen((current) => {
      const next = new Map(current);
      if (count === 0) next.delete(cardName);
      else next.set(cardName, count);
      return next;
    });
  const section = { chosen, onChoose: chooseCopies };

  return (
    <>
      <div className="space-y-2 px-5 pt-4">
        <p className="text-xs text-[var(--text-secondary)]">{t("hint")}</p>
        <label
          htmlFor={searchId}
          className="block text-xs text-[var(--text-secondary)]"
        >
          {t("search")}
        </label>
        <input
          id={searchId}
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          className="min-h-10 w-full rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--background)] px-3 text-base text-[var(--text-primary)] sm:text-sm [@media(pointer:coarse)]:min-h-11"
        />
      </div>
      {/* The list scrolls between the title and the actions. It keeps some height on a phone held
          sideways, where the whole dialog scrolls instead. */}
      <div className="min-h-40 flex-1 space-y-4 overflow-y-auto px-5 py-4">
        <LibrarySection
          title={t("basicLandTypes")}
          entries={lands}
          {...section}
        />
        <LibrarySection title={t("otherCards")} entries={others} {...section} />
        {lands.length + others.length === 0 && (
          <p className="text-sm text-[var(--text-secondary)]">
            {t("noMatch", { query })}
          </p>
        )}
      </div>
      <LibraryActions entries={entries} chosen={chosen} onPut={onPut} />
    </>
  );
}

/**
 * What is chosen so far, in words, where it goes, and the two ways to put it there. It goes onto
 * the battlefield until the player chooses the hand (US-07-14-01).
 */
function LibraryActions({
  entries,
  chosen,
  onPut,
}: {
  readonly entries: readonly LibraryEntry[];
  readonly chosen: ChosenCopies;
  readonly onPut: (find: LibraryFind) => void;
}) {
  const t = useTranslations("playtest.librarySearch");
  const locale = useLocale();
  const [to, setTo] = useState<LibraryFindDestination>("battlefield");
  const cardIds = cardIdsToTake(entries, chosen);
  const nameByCard = new Map(
    entries.map(({ cardName, name }) => [cardName, name])
  );
  const names = [...chosen].map(([cardName, count]) => {
    const name = nameByCard.get(cardName) ?? cardName;
    return count > 1 ? t("nameWithCount", { name, count }) : name;
  });
  const nothingChosen = cardIds.length === 0;

  return (
    <div
      className={cn(
        DIALOG_FOOTER,
        "space-y-3 border-t border-[var(--line)] px-5 py-3"
      )}
    >
      <output className="block text-xs text-[var(--text-secondary)]">
        {t("chosen", {
          count: cardIds.length,
          names: cardListText(names, locale),
        })}
      </output>
      <SegmentedControl
        aria-label={t("destination")}
        options={[
          { value: "battlefield", label: t("toBattlefield") },
          { value: "hand", label: t("toHand") },
        ]}
        value={to}
        onChange={setTo}
        size="touch"
        fullWidth
      />
      <div className="flex flex-col gap-2">
        <Button
          disabled={nothingChosen}
          onClick={() => onPut({ cardIds, to, shuffle: false })}
          className="min-h-10 [@media(pointer:coarse)]:min-h-11"
        >
          {t("put", { to })}
        </Button>
        <Button
          variant="secondary"
          disabled={nothingChosen}
          onClick={() => onPut({ cardIds, to, shuffle: true })}
          className="min-h-10 [@media(pointer:coarse)]:min-h-11"
        >
          {t("putAndShuffle", { to })}
        </Button>
      </div>
    </div>
  );
}
