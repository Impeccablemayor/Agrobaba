import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { getConversation, getMyConversations, getUnreadCount } from '../../lib/messages';
import { REALTIME_ACTIVE, REALTIME_BADGE } from '../../lib/queryPolicies';

/** All message polls pause while the tab is hidden - a background tab's badge stays stale
 *  until the user comes back, then TanStack's `refetchOnWindowFocus` fires an immediate check.
 *  That's the same user-visible freshness with a fraction of the requests, and is why
 *  `refetchIntervalInBackground` is set to `false` on every hook here (the default is already
 *  `false`; we set it explicitly so the intent is obvious). */
const BACKGROUND_POLLING = false;
const POLL_MS = 30 * 1000;

export function useMyConversations() {
  return useQuery({
    queryKey: ['messages', 'conversations'],
    queryFn: () => getMyConversations(),
    ...REALTIME_BADGE,
    refetchInterval: POLL_MS,
    refetchIntervalInBackground: BACKGROUND_POLLING,
    placeholderData: keepPreviousData,
  });
}

/** Active-thread poll. Was 10s - that was ~3x more frequent than the unread badge and ran even
 *  when the thread wasn't the foreground route (TanStack keeps polling as long as any observer
 *  exists). Raised to 30s and paused when the tab is hidden. New messages still arrive on send
 *  (the mutation invalidates the cache), on tab refocus (refetchOnWindowFocus default) and on
 *  explicit refetch; the polling is only for the "someone else sent me a message while I had
 *  this thread open" case. */
export function useConversation(partnerId?: string) {
  return useQuery({
    queryKey: ['messages', 'conversation', partnerId],
    queryFn: () => (partnerId ? getConversation(partnerId) : Promise.resolve([])),
    enabled: Boolean(partnerId),
    ...REALTIME_ACTIVE,
    refetchInterval: POLL_MS,
    refetchIntervalInBackground: BACKGROUND_POLLING,
    placeholderData: keepPreviousData,
  });
}

export function useUnreadMessagesCount(enabled = true) {
  return useQuery({
    queryKey: ['messages', 'unreadCount'],
    queryFn: () => getUnreadCount(),
    enabled,
    ...REALTIME_BADGE,
    refetchInterval: POLL_MS,
    refetchIntervalInBackground: BACKGROUND_POLLING,
  });
}
