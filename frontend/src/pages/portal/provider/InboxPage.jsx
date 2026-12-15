import { useState } from 'react'
import usePageMeta from '../../../hooks/usePageMeta'
import Icon from '../../../components/common/Icon'
import { INITIAL_INBOX_THREADS } from '../../../data/providerDashboardData'

const QUICK_REPLIES = [
  'I am on my way now.',
  'Confirmed for your scheduled time.',
  'I will send an updated quote shortly.',
]

export default function InboxPage() {
  usePageMeta({
    title: 'Provider Inbox — HANDY GRID',
    description: 'Message customers about bookings, arrival times, and quotes.',
  })

  const [threads, setThreads] = useState(INITIAL_INBOX_THREADS)
  const [activeId, setActiveId] = useState(INITIAL_INBOX_THREADS[0].id)
  const [draft, setDraft] = useState('')

  const activeThread = threads.find((t) => t.id === activeId) || threads[0]

  const selectThread = (id) => {
    setActiveId(id)
    setThreads((prev) => prev.map((t) => (t.id === id ? { ...t, unread: 0 } : t)))
  }

  const sendMessage = (text) => {
    const clean = text.trim()
    if (!clean || !activeThread) return
    const timeLabel = new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    })
    setThreads((prev) =>
      prev.map((t) =>
        t.id === activeThread.id
          ? {
              ...t,
              lastTime: timeLabel,
              messages: [
                ...t.messages,
                { id: `m-${Date.now()}`, sender: 'provider', text: clean, time: timeLabel },
              ],
            }
          : t,
      ),
    )
    setDraft('')
  }

  return (
    <div className="hg-provider-inbox-grid">
      <section className="hg-provider-panel p-3 d-flex flex-column gap-2">
        <h2 className="h6 fw-bold mb-1">Conversations</h2>
        {threads.map((thread) => {
          const isSelected = thread.id === activeThread?.id
          return (
            <button
              key={thread.id}
              type="button"
              onClick={() => selectThread(thread.id)}
              className={`text-start p-3 rounded-3 border bg-transparent ${
                isSelected ? 'border-primary bg-hg-soft' : ''
              }`}
            >
              <div className="d-flex align-items-center justify-content-between gap-2">
                <strong className="text-body">{thread.customerName}</strong>
                {thread.unread > 0 && (
                  <span className="hg-provider-pill is-confirmed">{thread.unread}</span>
                )}
              </div>
              <div className="small text-secondary text-truncate">
                {thread.bookingId} · {thread.serviceName}
              </div>
              <div className="small text-secondary mt-1">{thread.lastTime}</div>
            </button>
          )
        })}
      </section>

      <section className="hg-provider-panel d-flex flex-column justify-content-between gap-3">
        {activeThread ? (
          <>
            <div className="d-flex align-items-center justify-content-between border-bottom pb-2">
              <div>
                <h2 className="h6 fw-bold mb-0">{activeThread.customerName}</h2>
                <div className="small text-secondary">
                  {activeThread.bookingId} · {activeThread.serviceName}
                </div>
              </div>
            </div>

            <div className="hg-provider-chat-messages">
              {activeThread.messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`hg-provider-bubble ${
                    msg.sender === 'provider' ? 'is-provider' : 'is-customer'
                  }`}
                >
                  <div>{msg.text}</div>
                  <div className="small opacity-75 mt-1">{msg.time}</div>
                </div>
              ))}
            </div>

            <div className="d-flex flex-column gap-2">
              <div className="d-flex flex-wrap gap-2">
                {QUICK_REPLIES.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    className="btn btn-outline-secondary btn-sm"
                    onClick={() => sendMessage(chip)}
                  >
                    {chip}
                  </button>
                ))}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  sendMessage(draft)
                }}
                className="d-flex gap-2"
              >
                <input
                  type="text"
                  className="form-control"
                  placeholder="Write a reply to the customer…"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  aria-label="Message reply"
                />
                <button type="submit" className="btn btn-primary d-inline-flex align-items-center gap-1">
                  <Icon name="send" />
                  <span>Send</span>
                </button>
              </form>
            </div>
          </>
        ) : (
          <p className="text-secondary mb-0">Select a conversation to view messages.</p>
        )}
      </section>
    </div>
  )
}
