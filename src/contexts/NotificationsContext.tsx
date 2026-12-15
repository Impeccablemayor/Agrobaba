import { createContext, useCallback, useContext, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { getUnreadNotificationCount } from '../lib/notifications';
import { REALTIME_BADGE } from '../lib/queryPolicies';
import { useAuth } from './AuthContext';

interface NotificationsContextValue {
  unreadCount: number;
  refresh: () => void;
}

const NotificationsContext = createContext<NotificationsContextValue | null>(null);

/** Badge polls at a relaxed cadence while the tab is visible and pauses entirely while it is
 *  hidden (no user can see the badge then), refreshing immediately when the tab becomes visible
 *  again. 30s matches the messages badge and the admin queues' freshness window - same badge
 *  freshness in practice to a human reader, ~3x fewer requests than 10s. Push notifications
 *  (/api/notifications) have their own real-time path; this counter is just for the chip. */
const VISIBLE_POLL_MS = 30000;

export function NotificationsProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const { data: unreadCount = 0 } = useQuery({
    queryKey: ['notifications', 'unread'],
    queryFn: () => getUnreadNotificationCount(),
    enabled: Boolean(user),
    ...REALTIME_BADGE,
    refetchInterval: VISIBLE_POLL_MS,
    refetchIntervalInBackground: false,
  });

  const refresh = useCallback((): void => {
    void queryClient.invalidateQueries({ queryKey: ['notifications'] });
  }, [queryClient]);

  return (
    <NotificationsContext.Provider value={{ unreadCount, refresh }}>
      {children}
    </NotificationsContext.Provider>
  );
}

export function useNotificationsBadge(): NotificationsContextValue {
  const ctx = useContext(NotificationsContext);
  if (!ctx) throw new Error('useNotificationsBadge must be used within NotificationsProvider');
  return ctx;
}