import { useEffect, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { Navigate, useNavigate } from 'react-router-dom'
import { SettingsSubheader } from '../components/SettingsSubheader'
import { useAuth } from '../contexts/AuthContext'
import {
  canViewFeedbackInbox,
  fetchAppFeedbackInbox,
  signedFeedbackImageUrl,
  type FeedbackRow,
} from '../utils/feedbackApi'

type InboxItem = FeedbackRow & {
  imageUrls: string[]
}

function formatSubmittedAt(iso: string): string {
  try {
    return new Intl.DateTimeFormat(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(iso))
  } catch {
    return iso
  }
}

export function FeedbackInboxPage() {
  const navigate = useNavigate()
  const { user, loading } = useAuth()
  const [items, setItems] = useState<InboxItem[]>([])
  const [loadState, setLoadState] = useState<'loading' | 'ready' | 'error'>('loading')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (loading || !user || !canViewFeedbackInbox(user)) return
    let cancelled = false
    void (async () => {
      setLoadState('loading')
      const { rows, error: fetchError } = await fetchAppFeedbackInbox()
      if (cancelled) return
      if (fetchError) {
        setError(fetchError)
        setLoadState('error')
        return
      }
      const withUrls: InboxItem[] = []
      for (const row of rows) {
        const urls: string[] = []
        for (const path of row.image_paths ?? []) {
          const signed = await signedFeedbackImageUrl(path)
          if (signed) urls.push(signed)
        }
        withUrls.push({ ...row, imageUrls: urls })
      }
      if (!cancelled) {
        setItems(withUrls)
        setLoadState('ready')
      }
    })()
    return () => {
      cancelled = true
    }
  }, [loading, user])

  if (loading) {
    return (
      <main className="screen screen--profile-settings screen--profile-settings-loading screen--with-nav">
        <p className="profile-loading-text">Loading…</p>
      </main>
    )
  }

  if (!user) {
    return <Navigate to="/" replace />
  }

  if (!canViewFeedbackInbox(user)) {
    return <Navigate to="/profile/settings" replace />
  }

  return (
    <main className="screen screen--profile-settings screen--with-nav">
      <SettingsSubheader
        title="Feedback inbox"
        backLabel="Back to settings"
        onBack={() => navigate('/profile/settings')}
      />

      <div className="feedback-body feedback-body--inbox">
        {loadState === 'loading' ? (
          <p className="feedback-inbox-loading">
            <Loader2 size={20} className="feedback-inbox-loading__icon" aria-hidden />
            Loading feedback…
          </p>
        ) : null}

        {loadState === 'error' ? (
          <p className="feedback-banner feedback-banner--error">{error ?? 'Could not load feedback.'}</p>
        ) : null}

        {loadState === 'ready' && items.length === 0 ? (
          <p className="feedback-inbox-empty">No feedback yet.</p>
        ) : null}

        {loadState === 'ready' && items.length > 0 ? (
          <ul className="feedback-inbox-list">
            {items.map((item) => (
              <li key={item.id} className="feedback-inbox-card">
                <div className="feedback-inbox-card__meta">
                  <time dateTime={item.created_at}>{formatSubmittedAt(item.created_at)}</time>
                  {item.is_anonymous ? (
                    <span className="feedback-inbox-card__who">Anonymous</span>
                  ) : (
                    <span className="feedback-inbox-card__who">
                      {item.reporter_name ?? 'Player'}
                      {item.reporter_email ? (
                        <span className="feedback-inbox-card__email"> · {item.reporter_email}</span>
                      ) : null}
                    </span>
                  )}
                </div>
                <p className="feedback-inbox-card__message">{item.message}</p>
                {item.imageUrls.length > 0 ? (
                  <ul className="feedback-inbox-card__images">
                    {item.imageUrls.map((src) => (
                      <li key={src}>
                        <a href={src} target="_blank" rel="noopener noreferrer">
                          <img src={src} alt="" decoding="async" />
                        </a>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </main>
  )
}