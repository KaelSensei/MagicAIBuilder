/**
 * `GET /api/v1/openapi` — the machine-readable description of this API.
 *
 * Public and unauthenticated. A spec you need a credential to read cannot be
 * used to decide whether to ask for one, and it describes only the shape of the
 * endpoints, never anyone's data.
 */

import { NextResponse } from "next/server";
import { buildOpenApiDocument } from "@/lib/api/openapi";
import { requestOrigin } from "@/lib/api/request-origin";

/**
 * The document, whose server is the host it was downloaded from.
 *
 * Deliberately not `siteUrl()`: that is the site's public identity, and it
 * would tell a developer reading the spec on a preview deployment to call
 * production.
 */
export function GET(request: Request) {
  const document = buildOpenApiDocument(`${requestOrigin(request)}/api/v1`);

  return NextResponse.json(document, {
    headers: {
      // Immutable for a given deploy but not for a given version string, so a
      // short cache with revalidation rather than a long one.
      "Cache-Control": "public, max-age=300, must-revalidate",
    },
  });
}
