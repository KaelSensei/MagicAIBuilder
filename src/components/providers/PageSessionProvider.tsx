"use client";
/**
 * The Auth.js session of every page, given to the page once it is on screen
 * (I-71 slice 7).
 *
 * Auth.js's own `SessionProvider` changes its context as soon as the session
 * request answers. Around the page, that change made React throw away the
 * server's HTML when it came before the page was shown
 * (`lib/ui/when-page-is-shown`). So it stands beside the page here, not around
 * it, and a second provider of the same context, which `useSession` reads,
 * passes its value on at the right moment. Until then the page reads "loading",
 * as it does while the request runs.
 *
 * @module providers/PageSessionProvider
 */
import {
  SessionContext,
  SessionProvider,
  useSession,
  type SessionContextValue,
} from "next-auth/react";
import { startTransition, useEffect, useState, type ReactNode } from "react";
import { whenPageIsShown } from "@/lib/ui/when-page-is-shown";

/** What the server renders with, and the page until its session is known. */
const NOT_KNOWN_YET: SessionContextValue = {
  data: null,
  status: "loading",
  update: () => Promise.resolve(null),
};

/** Hands each value of the nearest `SessionProvider` to `onChange`. Renders nothing. */
function SessionRelay({
  onChange,
}: {
  readonly onChange: (session: SessionContextValue) => void;
}): null {
  const session = useSession();

  useEffect(
    () =>
      whenPageIsShown(() => {
        // A transition lets a part whose code is still loading hydrate first.
        startTransition(() => onChange(session));
      }),
    [onChange, session]
  );

  return null;
}

/**
 * Gives the session to the components inside it, through `useSession`.
 *
 * The window regaining focus asks for nothing: a sign-in or sign-out in another
 * tab reaches this one by Auth.js's own message.
 */
export function PageSessionProvider({
  children,
}: {
  readonly children: ReactNode;
}) {
  const [session, setSession] = useState(NOT_KNOWN_YET);

  return (
    <>
      <SessionProvider refetchOnWindowFocus={false}>
        <SessionRelay onChange={setSession} />
      </SessionProvider>
      <SessionContext.Provider value={session}>
        {children}
      </SessionContext.Provider>
    </>
  );
}
