/**
 * Which client a request is counted for when it has no account.
 *
 * Shared kernel, pure.
 *
 * @module rate-limit/client-ip
 */

/** What {@link getClientIp} answers when no header names the client. */
export const UNKNOWN_CLIENT_IP = "unknown";

const IPV6_GROUPS = 8;

/** The groups that name the network: a /64, the smallest one a client is given. */
const NETWORK_GROUPS = 4;

/** An IPv4 address written as IPv6, as a dual-stack socket reports it. */
const MAPPED_IPV4 = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i;

/**
 * Extract the client's address from a request, or {@link UNKNOWN_CLIENT_IP}.
 *
 * Prefers `x-real-ip` (set by the trusted proxy, e.g. Vercel) over
 * `x-forwarded-for`, whose first entry is client-spoofable.
 *
 * An IPv6 client is named by its /64 network. A home or a rented server holds
 * the whole network, and can send each request from another of its addresses,
 * so a count per address would never fill (RFC 6177 section 2,
 * https://www.rfc-editor.org/rfc/rfc6177, read 2026-12-26).
 */
export function getClientIp(request: Pick<Request, "headers">): string {
  const address =
    request.headers.get("x-real-ip") ??
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    UNKNOWN_CLIENT_IP;
  return MAPPED_IPV4.exec(address)?.[1] ?? networkOf(address);
}

/** An IPv6 address's /64, in one spelling; any other text as it is. */
function networkOf(address: string): string {
  if (!address.includes(":")) return address;
  const [head = "", tail] = address.split("::");
  const before = groupsOf(head);
  const after = groupsOf(tail ?? "");
  const skipped = Math.max(0, IPV6_GROUPS - before.length - after.length);
  const zeros = Array.from({ length: skipped }, () => "0");
  const groups = [...before, ...zeros, ...after];
  return `${groups.slice(0, NETWORK_GROUPS).join(":")}::/64`;
}

function groupsOf(part: string): string[] {
  return part
    .split(":")
    .filter((group) => group !== "")
    .map((group) => group.toLowerCase().replace(/^0+(?=.)/, ""));
}
