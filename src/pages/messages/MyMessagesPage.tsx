import { Link } from 'react-router-dom';
import { useMyConversations } from '../../hooks/queries/useMessages';
import { badgeCount, timeAgo } from '../../lib/format';
import { AccountLayout } from '../../components/account/AccountLayout';
import { EmptyState } from '../../components/ui/EmptyState';
import { RowsSkeleton } from '../../components/ui/Skeleton';

export default function MyMessagesPage() {
  const { data: conversations = [], isLoading: loading } = useMyConversations();
  const unreadTotal = conversations.reduce((s, c) => s + (c.unread || 0), 0);

  return (
    <AccountLayout
      title="Messages"
      description={unreadTotal > 0
        ? `${unreadTotal} unread message${unreadTotal !== 1 ? 's' : ''}. Your conversations with buyers, sellers and providers.`
        : 'Your conversations with buyers, sellers and providers.'}
      width="narrow"
    >
      {loading ? (
        <RowsSkeleton rows={4} label="Loading your messages…" />
      ) : conversations.length === 0 ? (
        <EmptyState
          icon="fa-comments"
          title="No messages yet"
          action={(
            <>
              <Link to="/shop" className="btn-primary">Browse the marketplace</Link>
              <Link to="/demands" className="btn-outline">View the Demand Board</Link>
            </>
          )}
        >
          Conversations start when you message a seller, book a service or respond to a demand.
        </EmptyState>
      ) : (
        <ul className="msg-list">
          {conversations.map((conv) => {
            const initial = conv.partnerName.charAt(0).toUpperCase();
            const lastMsg = conv.lastMessage.content.length > 80
              ? conv.lastMessage.content.substring(0, 80) + '…'
              : conv.lastMessage.content;
            const contextMsg = conv.messages.find((m) => m.productName || m.demandTitle);
            const contextLabel = contextMsg?.demandTitle || contextMsg?.productName || null;
            const unread = conv.unread > 0;
            return (
              <li key={conv.partnerId}>
                <Link
                  to={`/messages/${conv.partnerId}?partnerName=${encodeURIComponent(conv.partnerName)}`}
                  className={`msg-item${unread ? ' is-unread' : ''}`}
                >
                  <span className="msg-avatar" aria-hidden="true">{initial}</span>
                  <span className="msg-body">
                    <span className="msg-top">
                      <span className="msg-name">{conv.partnerName}</span>
                      <span className="msg-time">{timeAgo(conv.lastMessage.createdAt)}</span>
                    </span>
                    {contextLabel && (
                      <span className="msg-context">
                        <i className={`fa-solid ${contextMsg?.demandTitle ? 'fa-clipboard-list' : 'fa-tag'}`} aria-hidden="true"></i> {contextLabel}
                      </span>
                    )}
                    <span className="msg-preview">{lastMsg}</span>
                  </span>
                  {unread && (
                    <span className="msg-badge">
                      {badgeCount(conv.unread)}<span className="visually-hidden"> unread</span>
                    </span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </AccountLayout>
  );
}
