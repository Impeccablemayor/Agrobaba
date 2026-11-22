import { useEffect, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useConversation } from '../../hooks/queries/useMessages';
import { useBooking } from '../../hooks/queries/useBookings';
import { markAsRead, sendMessage } from '../../lib/messages';
import type { Message, ServiceBooking } from '../../types';
import { useMessagesBadge } from '../../contexts/MessagesContext';
import { useAuth } from '../../contexts/AuthContext';
import { BookingSummaryCard } from '../../components/BookingSummaryCard';
import { Breadcrumb } from '../../components/Breadcrumb';

const QUICK_REPLIES = [
  '👋 Hi, is this still available?',
  '💰 What is your best price?',
  '📍 Where is the pickup location?',
  '🚚 Can you arrange delivery?',
];

const EMOJIS = ['😊', '👍', '🤝', '🌾', '🚜', '📦', '💰', '🙏'];

function formatMessageTime(dateStr: string): string {
  try {
    const d = new Date(dateStr);
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

function getDayKey(dateStr: string): string {
  try {
    const d = new Date(dateStr);
    return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  } catch {
    return 'unknown';
  }
}

function formatDayDivider(dateStr: string): string {
  try {
    const d = new Date(dateStr);
    const now = new Date();
    const isToday = d.toDateString() === now.toDateString();
    if (isToday) return 'Today';

    const yesterday = new Date(now);
    yesterday.setDate(now.getDate() - 1);
    if (d.toDateString() === yesterday.toDateString()) return 'Yesterday';

    return d.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: d.getFullYear() !== now.getFullYear() ? 'numeric' : undefined,
    });
  } catch {
    return dateStr;
  }
}

export default function ChatPage() {
  const { partnerId } = useParams();
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const { refresh: refreshUnread } = useMessagesBadge();
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const partnerName = searchParams.get('partnerName') || 'User';
  const productId = searchParams.get('productId');
  const productName = searchParams.get('productName') || '';
  const bookingId = searchParams.get('bookingId');

  const { data: messages = [], isLoading: loading, refetch: refetchConversation } = useConversation(partnerId);
  const { data: fetchedBooking } = useBooking(bookingId ?? undefined);

  const [booking, setBooking] = useState<ServiceBooking | null>(null);
  useEffect(() => {
    if (fetchedBooking) setBooking(fetchedBooking);
  }, [fetchedBooking]);

  const [input, setInput] = useState(
    productName ? `Hi! I'm interested in your listing: "${productName}". Is it still available?` : ''
  );
  const [sending, setSending] = useState(false);
  const [showEmojis, setShowEmojis] = useState(false);
  const [contextBannerVisible, setContextBannerVisible] = useState(true);

  const conversationContext = messages.find((m) => m.productName || m.demandTitle);
  const displayProductName = conversationContext?.productName || (messages.length === 0 ? productName : '');
  const displayProductId = conversationContext?.productId || (messages.length === 0 ? productId : null);
  const displayDemandTitle = conversationContext?.demandTitle || '';
  const displayDemandId = conversationContext?.demandId || null;

  useEffect(() => {
    if (partnerId && messages.length > 0) {
      void markAsRead(partnerId).then(() => refreshUnread());
    }
  }, [partnerId, messages.length, refreshUnread]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages]);

  if (!partnerId) return null;

  async function handleSend() {
    if (sending) return;
    const content = input.trim();
    if (!content) return;

    setSending(true);
    const sent = await sendMessage({
      receiverId: partnerId!,
      receiverName: partnerName,
      content,
      productId: displayProductId || null,
      productName: displayProductName || null,
      demandId: displayDemandId || null,
      demandTitle: displayDemandTitle || null,
    });

    if (sent) {
      setInput('');
      setShowEmojis(false);
      await refetchConversation();
      await refreshUnread();
    }
    setSending(false);
  }

  function handleQuickReply(text: string) {
    setInput(text);
    inputRef.current?.focus();
  }

  function handleAddEmoji(emoji: string) {
    setInput((prev) => prev + emoji);
    inputRef.current?.focus();
  }

  // Group messages by day for date pills
  const dayGroups: { dayLabel: string; items: Message[] }[] = [];
  let currentDayKey = '';
  let currentGroup: { dayLabel: string; items: Message[] } | null = null;

  messages.forEach((m) => {
    const dayKey = getDayKey(m.createdAt);
    if (dayKey !== currentDayKey) {
      currentDayKey = dayKey;
      currentGroup = { dayLabel: formatDayDivider(m.createdAt), items: [m] };
      dayGroups.push(currentGroup);
    } else if (currentGroup) {
      currentGroup.items.push(m);
    }
  });

  return (
    <div className="section chat-page-root">
      <div className="container chat-container">
        <Breadcrumb items={[
          { label: 'Home', href: '/' },
          { label: 'My account', href: '/account' },
          { label: 'Messages', href: '/messages' },
          { label: partnerName },
        ]} />

        <div className="chat-window">
          {/* WhatsApp Chat Header */}
          <div className="chat-header">
            <div className="chat-header-left">
              <Link to="/messages" className="chat-back-btn" title="Back to messages" aria-label="Back to messages">
                <i className="fa-solid fa-arrow-left" aria-hidden="true"></i>
              </Link>
              <div className="chat-avatar-wrap" aria-hidden="true">
                <span className="chat-avatar">
                  {(partnerName.charAt(0) || '?').toUpperCase()}
                </span>
              </div>
              <div className="chat-header-info">
                <h1 className="chat-header-name">{partnerName}</h1>
                {!contextBannerVisible && (displayProductName || displayDemandTitle) && (
                  <span className="chat-header-status">About: {displayDemandTitle || displayProductName}</span>
                )}
              </div>
            </div>

            <div className="chat-header-actions">
              {displayProductId && (
                <Link
                  to={`/shop/product/${displayProductId}`}
                  className="chat-header-btn"
                  title="View referenced product"
                  aria-label="View the listing"
                >
                  <i className="fa-solid fa-bag-shopping" aria-hidden="true"></i>
                </Link>
              )}
              {displayDemandId && (
                <Link
                  to={`/demands/${displayDemandId}`}
                  className="chat-header-btn"
                  title="View referenced demand"
                  aria-label="View the demand"
                >
                  <i className="fa-solid fa-clipboard-list" aria-hidden="true"></i>
                </Link>
              )}
              <button
                type="button"
                className="chat-header-btn"
                onClick={() => refetchConversation()}
                aria-label="Refresh conversation"
              >
                <i className={`fa-solid fa-arrow-rotate-right ${loading ? 'fa-spin' : ''}`} aria-hidden="true"></i>
              </button>
            </div>
          </div>

          {/* Service Booking Card if present */}
          {booking && (
            <BookingSummaryCard booking={booking} currentUserId={user?.id || ''} onUpdated={setBooking} />
          )}

          {/* Pinned Context Banner (Regarding Product or Demand) */}
          {!booking && contextBannerVisible && (displayProductName || displayDemandTitle) && (
            <div className="chat-context-banner">
              <div className="chat-context-info">
                <div className="chat-context-icon">
                  <i className={`fa-solid ${displayDemandTitle ? 'fa-clipboard-list' : 'fa-tag'}`}></i>
                </div>
                <div>
                  <div className="chat-context-kind">
                    {displayDemandTitle ? 'About a demand' : 'About a listing'}
                  </div>
                  <div className="chat-context-title">
                    {displayDemandTitle || displayProductName}
                  </div>
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                {displayProductId && (
                  <Link to={`/shop/product/${displayProductId}`} className="chat-context-link">
                    View<span className="visually-hidden"> listing</span>
                  </Link>
                )}
                {displayDemandId && (
                  <Link to={`/demands/${displayDemandId}`} className="chat-context-link">
                    View<span className="visually-hidden"> demand</span>
                  </Link>
                )}
                <button
                  type="button"
                  className="chat-context-close"
                  onClick={() => setContextBannerVisible(false)}
                  title="Hide banner"
                  aria-label="Hide context banner"
                >
                  <i className="fa-solid fa-xmark" aria-hidden="true"></i>
                </button>
              </div>
            </div>
          )}

          {/* Messages Stream */}
          <div className="chat-messages" role="log" tabIndex={0} aria-live="polite" aria-label={`Conversation with ${partnerName}`}>
            {/* WhatsApp Security Notice */}
            <p className="chat-security-notice">
              <i className="fa-solid fa-shield-halved" aria-hidden="true"></i>
              <span>Keep the conversation on AgroBaba. Messages with phone numbers or emails can’t be sent.</span>
            </p>

            {loading && messages.length === 0 ? (
              <div className="chat-state" role="status">
                <i className="fa-solid fa-spinner fa-spin" aria-hidden="true"></i>
                <span>Loading conversation…</span>
              </div>
            ) : messages.length === 0 ? (
              <div className="chat-state">
                <span className="chat-state-icon" aria-hidden="true"><i className="fa-regular fa-comments"></i></span>
                <p className="chat-state-title">No messages yet</p>
                <p>Write a message below, or tap a suggested question, to start talking with {partnerName}.</p>
              </div>
            ) : (
              dayGroups.map((group) => (
                <div key={group.dayLabel} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {/* WhatsApp Centered Date Pill */}
                  <div className="chat-date-pill">{group.dayLabel}</div>

                  {group.items.map((m) => {
                    const isSent = m.senderId === user?.id;
                    return (
                      <div
                        key={m.id}
                        className={`chat-bubble ${isSent ? 'sent' : 'received'}`}
                      >
                        <div className="chat-bubble-content">{m.content}</div>
                        <div className="chat-bubble-footer">
                          <span>{formatMessageTime(m.createdAt)}</span>
                          {isSent && (
                            <>
                              <i
                                className={`fa-solid fa-check-double chat-check-double ${m.read ? 'read' : 'unread'}`}
                                aria-hidden="true"
                              ></i>
                              <span className="visually-hidden">{m.read ? 'Read' : 'Sent'}</span>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ))
            )}
            <div ref={messagesEndRef}></div>
          </div>

          {/* Quick-reply suggestions */}
          <div className="chat-quick-replies" role="group" aria-label="Suggested questions">
            {QUICK_REPLIES.map((reply) => (
              <button
                key={reply}
                type="button"
                className="quick-reply-chip"
                onClick={() => handleQuickReply(reply)}
              >
                {reply}
              </button>
            ))}
          </div>

          {/* Optional Quick Emoji Bar */}
          {showEmojis && (
            <div className="chat-emoji-bar" role="group" aria-label="Emoji">
              {EMOJIS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  className="chat-emoji-btn"
                  onClick={() => handleAddEmoji(emoji)}
                >
                  {emoji}
                </button>
              ))}
            </div>
          )}

          {/* WhatsApp Input Bar */}
          <div className="chat-input-bar">
            <button
              type="button"
              className={`chat-input-action-btn ${showEmojis ? 'active' : ''}`}
              onClick={() => setShowEmojis(!showEmojis)}
              aria-label="Add emoji"
              aria-expanded={showEmojis}
            >
              <i className="fa-regular fa-face-smile" aria-hidden="true"></i>
            </button>

            <div className="chat-input-field-wrap">
              <input
                ref={inputRef}
                type="text"
                className="chat-input-field"
                aria-label={`Message to ${partnerName}`}
                placeholder="Write a message…"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSend();
                  }
                }}
              />
            </div>

            <button
              type="button"
              className="chat-send-circle-btn"
              onClick={handleSend}
              disabled={sending || !input.trim()}
              title="Send message"
              aria-label="Send message"
            >
              {sending ? (
                <i className="fa-solid fa-spinner fa-spin" aria-hidden="true"></i>
              ) : (
                <i className="fa-solid fa-paper-plane" aria-hidden="true"></i>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
