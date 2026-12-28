"use client";
/**
 * The printings the player pinned, in Settings → Printings: what each one is, and the button that
 * removes its pin (I-57 slice 11, requirements 5.2 and 5.3).
 *
 * The list is asked once the page is there, so the rule above never waits for Scryfall. A pin that
 * Scryfall no longer serves, or gave no answer for, is still listed, with the reason in words.
 *
 * @module components/settings/printings/PinnedPrintings
 */
import { useId, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { WholeCard } from "@/components/deck/WholeCard";
import { HelpLink } from "@/components/help/HelpLink";
import { Button } from "@/components/ui/Button";
import { ErrorLine } from "@/components/ui/ErrorLine";
import { MAX_PRINTING_PINS, type ListedPin } from "@/lib/printing/printing-pin";
import {
  fetchPins,
  unpinPrinting,
  type PinRefusal,
} from "@/lib/printing/printing-pin-requests";
import { PANEL_CLASS } from "./panel-class";

const PINS_KEY = ["printing-pins"] as const;

function PinnedPrinting({
  pin,
  onRemove,
}: {
  readonly pin: ListedPin;
  readonly onRemove: (pin: ListedPin) => void;
}) {
  const t = useTranslations("settings.printings.pins");
  const { cardName, setName, setCode, collectorNumber, imageUri, state } = pin;
  const code = setCode.toUpperCase();
  return (
    <li className="flex items-center gap-3 py-2">
      {/* The name beside it says the card. */}
      <div className="w-12 shrink-0" aria-hidden="true">
        <WholeCard name="" imageUri={imageUri} />
      </div>
      <div className="min-w-0 flex-1 text-sm break-words text-[var(--text-secondary)]">
        <p className="font-medium text-[var(--text-primary)]">{cardName}</p>
        <p>
          {setName
            ? t("set", { set: setName, code, number: collectorNumber })
            : t("code", { code, number: collectorNumber })}
        </p>
        {state !== "served" && <p>{t(`state.${state}`)}</p>}
      </div>
      <Button
        variant="secondary"
        aria-label={t("removeNamed", { name: cardName })}
        onClick={() => onRemove(pin)}
      >
        {t("remove")}
      </Button>
    </li>
  );
}

/** What the last removal came to. */
type Removal =
  | { readonly kind: "removed"; readonly name: string }
  | { readonly kind: "refused"; readonly why: PinRefusal };

/** The pins, and the removal of one at a time. */
function usePins() {
  const queryClient = useQueryClient();
  const pins = useQuery({
    queryKey: PINS_KEY,
    queryFn: fetchPins,
    retry: false,
    // Asked at each visit: a pin may have been added in a deck since.
    gcTime: 0,
    refetchOnWindowFocus: false,
  });
  const [removal, setRemoval] = useState<Removal | null>(null);
  const newsLine = useRef<HTMLOutputElement>(null);
  const isRemoving = useRef(false);

  const remove = async ({ scryfallId, cardName }: ListedPin) => {
    if (isRemoving.current) return;
    isRemoving.current = true;
    const why = await unpinPrinting(scryfallId);
    isRemoving.current = false;
    if (why) {
      setRemoval({ kind: "refused", why });
      return;
    }
    // The button pressed leaves with its row.
    newsLine.current?.focus();
    setRemoval({ kind: "removed", name: cardName });
    queryClient.setQueryData<readonly ListedPin[]>(PINS_KEY, (listed) =>
      listed?.filter((pin) => pin.scryfallId !== scryfallId)
    );
  };
  return { pins, removal, newsLine, remove };
}

export function PinnedPrintings() {
  const t = useTranslations("settings.printings.pins");
  const headingId = useId();
  const { pins, removal, newsLine, remove } = usePins();

  return (
    <section aria-labelledby={headingId} className={PANEL_CLASS}>
      <h2
        id={headingId}
        className="text-base font-semibold text-[var(--text-primary)]"
      >
        {t("heading")}
      </h2>
      <p className="text-sm text-[var(--text-secondary)]">{t("explain")}</p>
      <p className="text-sm text-[var(--text-secondary)]">{t("kept")}</p>
      {/* Always there, even empty: it takes the focus of a button that leaves. */}
      <output
        ref={newsLine}
        tabIndex={-1}
        className="block text-sm font-medium text-[var(--text-primary)] outline-none empty:sr-only"
      >
        {removal?.kind === "removed" && t("removed", { name: removal.name })}
      </output>
      {removal?.kind === "refused" && (
        <ErrorLine className="text-sm">
          {t(
            `notRemoved.${removal.why === "signedOut" ? "signedOut" : "failed"}`
          )}
        </ErrorLine>
      )}
      {pins.isError ? (
        <div className="space-y-2">
          <ErrorLine className="text-sm">{t("failed")}</ErrorLine>
          <Button
            variant="secondary"
            size="md"
            onClick={() => void pins.refetch()}
          >
            {t("retry")}
          </Button>
        </div>
      ) : (
        <p className="text-sm text-[var(--text-secondary)]">
          {pins.data
            ? t("count", { count: pins.data.length, max: MAX_PRINTING_PINS })
            : t("loading")}
        </p>
      )}
      {/* How to pin one is said above. */}
      {pins.data?.length === 0 && <HelpLink to="choose-a-printing" />}
      {pins.data && pins.data.length > 0 && (
        <ul className="divide-y divide-[var(--line)]">
          {pins.data.map((pin) => (
            <PinnedPrinting
              key={pin.scryfallId}
              pin={pin}
              onRemove={(removed) => void remove(removed)}
            />
          ))}
        </ul>
      )}
    </section>
  );
}
