import { api } from './api';
import { showToast } from './toastBus';
import type { Notification } from '../types';

interface ApiNotification {
  id: number;
  type: string;
  title: string;
  body: string;
  link: string | null;
  read: boolean;
  createdAt: string;
}

function mapNotification(n: ApiNotification): Notification {
  return {
    id: String(n.id),
    type: n.type,
    title: n.title,
    body: n.body,
    link: n.link,
    read: n.read,
    createdAt: n.createdAt,
  };
}

export async function getMyNotifications(): Promise<Notification[]> {
  try {
    const data = await api.get<ApiNotification[]>('/api/notifications/me');
    return (data || []).map(mapNotification);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unable to load notifications';
    showToast(message, 'error');
    return [];
  }
}

/** Paginated inbox fetch — the notification bell only shows the most recent handful, so we no
 *  longer need to pull the user's entire notifications history every time it opens. Backend
 *  returns a Spring Slice `{ content, number, size, numberOfElements, first, last, ... }`;
 *  we flatten to the Notification[] the UI expects. */
interface ApiNotificationSlice {
  content: ApiNotification[];
}

export async function getMyNotificationsFirstPage(size = 20): Promise<Notification[]> {
  try {
    const params = new URLSearchParams();
    params.set('page', '0');
    params.set('size', String(Math.max(1, Math.min(size, 100))));
    const data = await api.get<ApiNotificationSlice>(`/api/notifications/me?${params.toString()}`);
    return (data?.content || []).map(mapNotification);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unable to load notifications';
    showToast(message, 'error');
    return [];
  }
}

export async function getUnreadNotificationCount(): Promise<number> {
  try {
    return await api.get<number>('/api/notifications/unread');
  } catch {
    return 0;
  }
}

export async function markNotificationAsRead(id: string): Promise<void> {
  try {
    await api.put(`/api/notifications/${id}/read`);
  } catch {
    /* non-critical */
  }
}

export async function markAllNotificationsAsRead(): Promise<void> {
  try {
    await api.put('/api/notifications/read-all');
  } catch {
    /* non-critical */
  }
}
