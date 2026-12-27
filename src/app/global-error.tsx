"use client";

import { useEffect, useState } from "react";
import * as Sentry from "@sentry/nextjs";
import { REPORT_PROBLEM_PATH } from "@/lib/bug-report/report-address";
import { reportAddressFromUrl } from "@/lib/bug-report/report-address-from-url";

interface GlobalErrorProps {
  readonly error: Error & { readonly digest?: string };
  readonly reset: () => void;
}

/**
 * Last-resort boundary for failures in the root layout itself.
 *
 * It replaces the whole document, so it must render its own `<html>`/`<body>`
 * and cannot rely on providers — including next-intl. Copy stays in English.
 * The report form it leads to is in the language of the address (I-52
 * requirement 2.2).
 */
export default function GlobalError({ error, reset }: GlobalErrorProps) {
  const reportHref = useCapturedErrorReport(error);

  return (
    <html lang="en">
      <body
        style={{
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          margin: 0,
          padding: "1.5rem",
          background: "#0e0f10",
          color: "#eceded",
          fontFamily: "system-ui, sans-serif",
          textAlign: "center",
        }}
      >
        <div style={{ maxWidth: "28rem" }}>
          <h1 style={{ fontSize: "1.25rem", margin: "0 0 0.5rem" }}>
            Something went wrong
          </h1>

          <p
            style={{
              fontSize: "0.875rem",
              opacity: 0.7,
              margin: "0 0 1.5rem",
              lineHeight: 1.5,
            }}
          >
            An unexpected error interrupted the application. The problem has
            been reported.
          </p>

          <button
            type="button"
            onClick={reset}
            style={{
              padding: "0.5rem 1rem",
              borderRadius: "0.5rem",
              border: "none",
              background: "#eceded",
              color: "#111213",
              fontSize: "0.875rem",
              fontWeight: 500,
              cursor: "pointer",
            }}
          >
            Try again
          </button>

          <p style={{ margin: "1rem 0 0", fontSize: "0.875rem" }}>
            {/* A plain link: the page is loaded afresh, without the layout that failed. */}
            <a
              href={reportHref}
              style={{
                display: "inline-block",
                padding: "0.75rem",
                color: "inherit",
              }}
            >
              Report a problem
            </a>
          </p>

          {error.digest && (
            <p
              style={{ marginTop: "1.5rem", fontSize: "0.75rem", opacity: 0.5 }}
            >
              Reference: {error.digest}
            </p>
          )}
        </div>
      </body>
    </html>
  );
}

/** Sends the error to Sentry, then gives the report form's address with its codes. */
function useCapturedErrorReport(error: GlobalErrorProps["error"]): string {
  const [reportHref, setReportHref] = useState(REPORT_PROBLEM_PATH);

  useEffect(() => {
    const errorEventId = Sentry.captureException(error);
    setReportHref(
      reportAddressFromUrl(window.location.pathname, {
        errorDigest: error.digest,
        errorEventId,
      })
    );
  }, [error]);

  return reportHref;
}
