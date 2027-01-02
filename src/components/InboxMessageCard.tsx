import { Ticket } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import type { InboxMessage } from '../utils/inboxMessages'

type InboxMessageCardProps = {
  message: InboxMessage
}

export function InboxMessageCard({ message }: InboxMessageCardProps) {
  const navigate = useNavigate()

  return (
    <article className="inbox-message">
      <header className="inbox-message__head">
        <p className="inbox-message__eyebrow">{message.eyebrow}</p>
        <h2 className="inbox-message__title">{message.title}</h2>
      </header>

      <div className="inbox-message__body">
        {message.body.map((paragraph, index) => (
          <p key={index} className="inbox-message__paragraph">
            {paragraph}
          </p>
        ))}
      </div>

      <section className="inbox-message__prizes" aria-labelledby={`${message.id}-prizes-heading`}>
        <h3 id={`${message.id}-prizes-heading`} className="inbox-message__prizes-heading">
          {message.prizesHeading}
        </h3>
        <ul className="inbox-message__prize-list">
          {message.prizes.map((prize) => (
            <li key={prize.id} className="inbox-message__prize">
              {prize.imageUrl ? (
                <img
                  className="inbox-message__prize-img"
                  src={prize.imageUrl}
                  alt=""
                  width={44}
                  height={44}
                  decoding="async"
                />
              ) : (
                <span className="inbox-message__prize-icon" aria-hidden>
                  <Ticket size={22} strokeWidth={2} />
                </span>
              )}
              <div className="inbox-message__prize-text">
                <p className="inbox-message__prize-title">{prize.title}</p>
                <p className="inbox-message__prize-subtitle">{prize.subtitle}</p>
              </div>
              {prize.routePath && prize.actionLabel ? (
                <button
                  type="button"
                  className="inbox-message__prize-btn"
                  onClick={() => navigate(prize.routePath!)}
                >
                  {prize.actionLabel}
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      </section>

      <footer className="inbox-message__signoff">{message.signOff}</footer>
    </article>
  )
}