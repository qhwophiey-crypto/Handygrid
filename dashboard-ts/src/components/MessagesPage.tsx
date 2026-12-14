import React, { useState } from 'react';
import type { ChatMessage, ChatThread } from '../types/dashboard';

interface MessagesPageProps {
  threads: ChatThread[];
  messages: ChatMessage[];
  wsConnected: boolean;
  onSendMessage: (threadId: string, content: string) => void;
  onSelectThread: (threadId: string) => void;
}

export const MessagesPage: React.FC<MessagesPageProps> = ({
  threads,
  messages,
  wsConnected,
  onSendMessage,
  onSelectThread,
}) => {
  const [activeThreadId, setActiveThreadId] = useState(threads[0]?.id || '');
  const [draft, setDraft] = useState('');

  const activeThread = threads.find((t) => t.id === activeThreadId) || threads[0];
  const threadMessages = activeThread
    ? messages.filter((m) => m.threadId === activeThread.id)
    : [];

  const handleSelect = (id: string) => {
    setActiveThreadId(id);
    onSelectThread(id);
  };

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim() || !activeThread) return;
    onSendMessage(activeThread.id, draft.trim());
    setDraft('');
  };

  return (
    <div className="row g-4">
      <div className="col-lg-4">
        <div className="hg-card p-3 h-100">
          <div className="d-flex justify-content-between align-items-center pb-2 mb-3 border-bottom border-navy-subtle">
            <h2 className="h6 fw-bold text-uppercase mb-0">Conversations</h2>
            <span className="hg-badge-soft">
              {wsConnected ? 'STOMP Live' : 'Offline'}
            </span>
          </div>
          {threads.length === 0 ? (
            <div className="p-3 rounded-3 border border-navy-subtle text-navy-muted small">
              No active conversations yet. Threads appear once connected to your backend.
            </div>
          ) : (
            <div className="d-flex flex-column gap-2">
              {threads.map((thread) => {
                const isSelected = thread.id === activeThread?.id;
                return (
                  <button
                    key={thread.id}
                    type="button"
                    onClick={() => handleSelect(thread.id)}
                    className={`text-start p-3 rounded-3 border ${
                      isSelected
                        ? 'bg-navy text-white border-navy'
                        : 'bg-white border-navy-subtle'
                    }`}
                  >
                    <div className="d-flex justify-content-between align-items-center mb-1">
                      <span className="fw-bold">{thread.providerName}</span>
                      {thread.unreadCount > 0 && !isSelected && (
                        <span className="hg-badge-solid py-0 px-2">{thread.unreadCount}</span>
                      )}
                    </div>
                    <div
                      className={`small ${
                        isSelected ? 'text-white-muted' : 'text-navy-muted'
                      }`}
                    >
                      {thread.providerCompany} • {thread.bookingRef}
                    </div>
                    <div
                      className={`small fw-semibold mt-1 ${
                        isSelected ? 'text-white' : ''
                      }`}
                    >
                      {thread.bookingTitle}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <div className="col-lg-8">
        <div className="hg-card d-flex flex-column" style={{ minHeight: 500 }}>
          {activeThread ? (
            <>
              <div className="p-3 p-md-4 border-bottom border-navy-subtle d-flex justify-content-between align-items-center">
                <div>
                  <h3 className="h6 fw-bold mb-0">{activeThread.providerName}</h3>
                  <div className="small text-navy-muted">
                    {activeThread.providerCompany} • {activeThread.bookingTitle} ({activeThread.bookingRef})
                  </div>
                </div>
                <span className="hg-badge-outline">Verified Pro</span>
              </div>

              <div className="p-3 p-md-4 flex-grow-1 d-flex flex-column gap-3 overflow-auto">
                {threadMessages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`d-flex flex-column ${
                      msg.sender === 'customer' ? 'align-items-end' : 'align-items-start'
                    }`}
                  >
                    <div
                      className={
                        msg.sender === 'customer'
                          ? 'hg-chat-bubble-customer'
                          : 'hg-chat-bubble-provider'
                      }
                    >
                      <div className="small">{msg.content}</div>
                    </div>
                    <small className="text-navy-muted mt-1">
                      {msg.senderName} • {msg.timestamp}
                    </small>
                  </div>
                ))}
              </div>

              <form
                onSubmit={handleSend}
                className="p-3 border-top border-navy-subtle d-flex gap-2"
              >
                <input
                  type="text"
                  className="form-control"
                  placeholder={`Message ${activeThread.providerName}...`}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                />
                <button type="submit" className="btn btn-hg-navy px-4">
                  Send
                </button>
              </form>
            </>
          ) : (
            <div className="p-5 m-auto text-center text-navy-muted">
              No messages yet. Link your STOMP WebSocket backend to chat live with assigned providers.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
