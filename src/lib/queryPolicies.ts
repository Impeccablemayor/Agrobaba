/**
 * Centralised TanStack Query caching policies.
 *
 * Before this module, every hook picked its own `staleTime` / `gcTime` by hand. That made the
 * cache behaviour hard to reason about and let obvious regressions slip in (a 10 s staleTime on
 * an active-conversation poll next to a 30 min staleTime on categories). Each hook now imports
 * the policy that matches the data's freshness profile; tuning happens in one file.
 *
 * The brief's recommended freshness windows are encoded below. Numbers are deliberately named
 * (not inlined) so a review can grep for the policy constant and see every surface that uses it.
 *
 * `staleTime`:  how long cached data is considered fresh. Within this window, re-mounts,
 *               window-focus events and reconnects do NOT refetch (the global defaults still
 *               respect the window).
 * `gcTime`:     how long an unmounted query's data stays in memory before being dropped. Longer
 *               gcTime means a returning user sees instant placeholder data from the cache more
 *               often. Trade-off: memory.
 *
 * Do NOT use these for mutations or for queries that must always revalidate (e.g. payment
 * verification polling, dispute evidence uploads). Those stay case-by-case.
 */

const SECOND = 1_000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;

/** Reference data that only changes via admin / migration (categories, states/cities, fee
 *  schedules, inspection policies, banks). Backed by the backend's in-process caches as well,
 *  so the real cost of a miss is small — but keeping the window generous lets a whole browse
 *  session avoid every refetch. */
export const STATIC_REFERENCE = {
  staleTime: 30 * MINUTE,
  gcTime: HOUR,
} as const;

/** Reference data that is effectively immutable from the client's perspective and large enough
 *  that re-fetching it is wasteful (geography). Separate policy so we can safely go longer than
 *  the general static window. */
export const STATIC_LARGE = {
  staleTime: 24 * HOUR,
  gcTime: 24 * HOUR,
} as const;

/** Lists of products / services / demands shown to buyers (shop grid, home rails, PDP related
 *  rail). Backed by server-side ETag + 30s private max-age, so even within the stale window a
 *  revalidation produces a 304 instead of a full body. 3 min matches the brief's lower bound;
 *  the upper (5 min) would be fine too — chose the lower to keep stock/price flips visible
 *  earlier for buyers. */
export const MARKETPLACE_LIST = {
  staleTime: 3 * MINUTE,
  gcTime: 10 * MINUTE,
} as const;

/** Single product / service detail page. Slightly longer than lists because the detail body is
 *  heavier and changes less often. Mutations on the product invalidate it immediately, so staying
 *  at 5 min is safe. */
export const MARKETPLACE_DETAIL = {
  staleTime: 5 * MINUTE,
  gcTime: 15 * MINUTE,
} as const;

/** A seller's own listing management (`/account/listings`, chooser dropdowns). Short because the
 *  seller is the mutator and expects to see their edits reflected without a hard refresh.
 *  Mutations already invalidate `['products']`, so this is really a ceiling, not a target. */
export const SELLER_WORKSPACE = {
  staleTime: 2 * MINUTE,
  gcTime: 10 * MINUTE,
} as const;

/** Signed-in user profile, roles, feature flags, personalisation state. Long because the
 *  session already invalidates on auth events. */
export const USER_PROFILE = {
  staleTime: 10 * MINUTE,
  gcTime: 30 * MINUTE,
} as const;

/** Dashboard summaries (admin overview, seller earnings, finance range stats). Needs to feel
 *  live without hammering the DB on every tab switch. */
export const DASHBOARD = {
  staleTime: 2 * MINUTE,
  gcTime: 10 * MINUTE,
} as const;

/** Orders, bookings, vendor orders, dispute lists. 1 min because fulfilment state changes are
 *  user-visible and acting on stale state is a real risk, but a tab switch inside a minute
 *  should not refetch. */
export const ORDERS = {
  staleTime: 60 * SECOND,
  gcTime: 5 * MINUTE,
} as const;

/** Notification/message counters and conversation lists. Driven primarily by the
 *  `refetchInterval` on the badge; the staleTime matches the interval so an intra-window
 *  re-mount doesn't bypass the polling. */
export const REALTIME_BADGE = {
  staleTime: 30 * SECOND,
  gcTime: 10 * MINUTE,
} as const;

/** Active conversation — the only truly "live" surface. Keep gcTime short because a user is
 *  unlikely to come back to a closed thread quickly and we don't want to hold onto stale
 *  message bodies. */
export const REALTIME_ACTIVE = {
  staleTime: 30 * SECOND,
  gcTime: 2 * MINUTE,
} as const;

/** Admin review queues (pending verifications, bank-review, payout queue). Short so admins
 *  always see current work, but not so short that two clicks in a row refetch. */
export const ADMIN_QUEUE = {
  staleTime: 30 * SECOND,
  gcTime: 5 * MINUTE,
} as const;

/** Verification and other sensitive status fetches where the value feeds a user-facing
 *  authority prompt. Same freshness as marketplace lists but kept here so a reviewer can tell
 *  the two surfaces apart at a glance. */
export const VERIFICATION = {
  staleTime: 3 * MINUTE,
  gcTime: 10 * MINUTE,
} as const;

/** Catalogue of all named policies — useful in dev tooling / docs. Not consumed at runtime. */
export const POLICIES = {
  STATIC_REFERENCE,
  STATIC_LARGE,
  MARKETPLACE_LIST,
  MARKETPLACE_DETAIL,
  SELLER_WORKSPACE,
  USER_PROFILE,
  DASHBOARD,
  ORDERS,
  REALTIME_BADGE,
  REALTIME_ACTIVE,
  ADMIN_QUEUE,
  VERIFICATION,
} as const;
