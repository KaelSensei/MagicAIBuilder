---
status: accepted
date: 2026-12-26
decision-makers: Project owner
---

# Count the rate limits that matter in PostgreSQL, and fall back to memory

## Context and Problem Statement

Every rate limit counted in the memory of one server instance. On Vercel, requests spread over
several instances that start and stop, so a limit of five meant five per instance, and a restart
cleared it. [I-05](../product/specs/i05-production-safety.md) M2 asks for one shared store and one
registry of limited routes. [I-61](../product/specs/i61-account-security.md) group 8 asks for
sign-in rules on top of it.

Where are the counters kept, and what happens when that place is away?

## Decision Drivers

- A limit against abuse holds whatever instance answers.
- A failure of the limiter must neither open the door nor close the site.
- No new service, dependency or bill for a site that has one database.
- Cheap public reads must not each cost a database write.
- The counters must not become a list of players' addresses.

## Considered Options

1. **PostgreSQL**, the database the site already has.
2. **Redis**, hosted (Upstash or similar).
3. **Vercel's firewall** rate limiting.
4. **Keep the memory** of each instance.

## Decision Outcome

Chosen option: 1, for the limits that matter, with option 4 for the others and as the fallback.

- We keep counters behind one port, `RateLimitStore` (`src/lib/rate-limit/rate-limit-store.ts`), with
  a PostgreSQL adapter and an in-memory one. One contract suite runs on both.
- A request is counted by **one upsert** whose `WHERE` holds the limit. There is no read before the
  write, and the database's clock is the only one.
- Each limit declares a **tier** in `src/lib/rate-limit/limits.ts`: `shared` where abuse hurts,
  `instance` for frequent reads that a cache mostly answers.
- Each verb of each route declares its limits in `src/lib/api/route-limits.ts`. A write without a
  limit must say why.
- A subject (account, address, e-mail) is stored as an **HMAC** under the Auth.js secret. A plain
  hash of an IPv4 address can be reversed by trying them all.
- When a query fails or takes over 500 ms, the instance counts in its own memory, and leaves the
  database alone for 30 seconds. Asking again on each request would add the timeout to every one of
  them, and Prisma prints an error line for each failed query.
- Later requests delete expired rows, one in a hundred, 500 rows at most. There is no cron job.

### Consequences

- Good, because a limit means what it says, and survives a deployment.
- Good, because the code can ship before its migration: it then behaves as it did before.
- Bad, because a request under a shared limit costs one more round trip to the database, and a
  sign-in up to six short queries.
- Bad, because during an outage of the database, or for 30 seconds after one slow query, the limits
  are per instance again.
- Bad, because changing the Auth.js secret clears the counters.

### Confirmation

`route-limits.test.ts` compares the registry with the route files. The contract suite runs on the
in-memory adapter in CI. On PostgreSQL it is opt-in (`CONTRACT_TEST_DATABASE_URL`), as the other
Prisma suites are.

## Pros and Cons of the Options

### Redis

- Good, because it is faster and expires keys by itself.
- Bad, because it is one more service to pay, watch and trust with the data, for a load the database
  carries easily today.

### Vercel's firewall

- Good, because it stops a flood before it reaches a function.
- Bad, because the plan allows one rate-limiting rule (I-05, 2026-11-19). It can guard the outside, and
  cannot hold a limit per route or per account.

### Memory only

- Good, because it is free and cannot fail.
- Bad, because it is the problem.

## More Information

- `INSERT … ON CONFLICT DO UPDATE`: <https://www.postgresql.org/docs/16/sql-insert.html> (read
  2026-12-26).
- Revisit if these writes show in the database's load: a Redis adapter would keep the same port and
  the same contract suite.
