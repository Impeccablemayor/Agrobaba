import { get as idbGet, set as idbSet, del as idbDel } from 'idb-keyval';
import type { QueryClient } from '@tanstack/react-query';
import { persistQueryClient, type Persister, type PersistedClient } from '@tanstack/react-query-persist-client';

/**
 * IndexedDB-backed TanStack Query persistence. Only an allow-listed set of query keys survive a
 * reload - never auth, money, cart or admin data. On boot, matching queries are populated
 * instantly from storage and revalidated in the background.
 *
 * IndexedDB (via idb-keyval) is async and runs off the main thread, so large payloads do not
 * block paint. localStorage would be simpler but synchronous and bounded at ~5 MB.
 */

const IDB_KEY = 'agrobaba:rq:v1';

/** Keys allowed to survive a reload. Keep tight - every entry here is data someone's browser
 *  will show BEFORE talking to the backend. Must never carry personally-identifying rows or
 *  anything financial. All of these are either reference data, public catalogue, or at most a
 *  signed-in user's own recommendations (viewer-keyed on the browser, not the shared disk). */
const ALLOWED_KEY_HEADS = new Set<string>([
  'categories',
  'locations',
  'personalization', // taxonomy only; viewer-keyed /me is dropped below
  'banks',
  'fees',
  'flashSales',
  'home', // small, viewer-keyed; safe per-browser
]);

/** Within an allowed head, individual keys to drop. */
const DENY_SECOND_LEVELS = new Set<string>([
  'personalization:me',
  'personalization:profile',
]);

function allow(queryKey: readonly unknown[]): boolean {
  const head = queryKey[0];
  if (typeof head !== 'string' || !ALLOWED_KEY_HEADS.has(head)) return false;
  const second = queryKey[1];
  if (typeof second === 'string' && DENY_SECOND_LEVELS.has(`${head}:${second}`)) return false;
  return true;
}

function createIdbPersister(): Persister {
  return {
    async persistClient(client: PersistedClient) {
      await idbSet(IDB_KEY, client);
    },
    async restoreClient() {
      return (await idbGet<PersistedClient>(IDB_KEY)) ?? undefined;
    },
    async removeClient() {
      await idbDel(IDB_KEY);
    },
  };
}

/** Bump this when a reference-data DTO shape changes so old clients drop their persisted copy. */
const CACHE_BUSTER = 'v1';

/** Call once at app boot, right after the QueryClient is created. Returns the unsubscribe fn. */
export function startQueryPersistence(client: QueryClient): () => void {
  if (typeof indexedDB === 'undefined') return () => {}; // SSR / tests without IDB
  const [unsub] = persistQueryClient({
    queryClient: client,
    persister: createIdbPersister(),
    // Max age in storage; older-than-this entries are dropped on restore.
    maxAge: 24 * 60 * 60 * 1000, // 24h
    buster: CACHE_BUSTER,
    dehydrateOptions: {
      shouldDehydrateQuery: (query) => {
        if (query.state.status !== 'success') return false;
        return allow(query.queryKey);
      },
    },
  });
  return unsub;
}
