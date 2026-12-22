import { useEffect, useRef, useState } from 'react'
import { ImagePlus, X } from 'lucide-react'
import { Navigate, useNavigate } from 'react-router-dom'
import { SettingsSubheader } from '../components/SettingsSubheader'
import { useAuth } from '../contexts/AuthContext'
import { isGuestUser } from '../utils/auth'
import {
  MAX_FEEDBACK_IMAGES,
  MAX_FEEDBACK_IMAGE_MB,
  submitAppFeedback,
} from '../utils/feedbackApi'

export function FeedbackPage() {
  const navigate = useNavigate()
  const { user, loading, isConfigured } = useAuth()
  const [isAnonymous, setIsAnonymous] = useState(false)
  const [message, setMessage] = useState('')
  const [files, setFiles] = useState<File[]>([])
  const [previews, setPreviews] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [sent, setSent] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    return () => {
      for (const url of previews) URL.revokeObjectURL(url)
    }
  }, [previews])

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

  if (isGuestUser(user)) {
    return <Navigate to="/profile" replace />
  }

  function addFiles(next: FileList | null) {
    if (!next?.length) return
    setError(null)
    const combined = [...files, ...Array.from(next)].slice(0, MAX_FEEDBACK_IMAGES)
    setFiles(combined)
    setPreviews((prev) => {
      for (const url of prev) URL.revokeObjectURL(url)
      return combined.map((file) => URL.createObjectURL(file))
    })
  }

  function removeFile(index: number) {
    setFiles((prev) => prev.filter((_, i) => i !== index))
    setPreviews((prev) => {
      const removed = prev[index]
      if (removed) URL.revokeObjectURL(removed)
      return prev.filter((_, i) => i !== index)
    })
  }

  async function handleSubmit() {
    setError(null)
    if (!user) return
    if (!isConfigured) {
      setError('Feedback needs Supabase to be configured.')
      return
    }
    setBusy(true)
    const { error: submitError } = await submitAppFeedback(user, {
      message,
      isAnonymous,
      imageFiles: files,
    })
    setBusy(false)
    if (submitError) {
      setError(submitError)
      return
    }
    setSent(true)
    setMessage('')
    setFiles([])
    setPreviews((prev) => {
      for (const url of prev) URL.revokeObjectURL(url)
      return []
    })
  }

  if (sent) {
    return (
      <main className="screen screen--profile-settings screen--with-nav">
        <SettingsSubheader
          title="Feedback"
          backLabel="Back to settings"
          onBack={() => navigate('/profile/settings')}
        />
        <div className="feedback-body feedback-body--centered">
          <div className="feedback-success">
            <p className="feedback-success__title">Thanks for your feedback</p>
            <p className="feedback-success__text">
              We read every message and use it to improve Eh Where?
            </p>
            <button
              type="button"
              className="feedback-submit"
              onClick={() => navigate('/profile/settings')}
            >
              Back to settings
            </button>
          </div>
        </div>
      </main>
    )
  }

  return (
    <main className="screen screen--profile-settings screen--with-nav">
      <SettingsSubheader
        title="Feedback"
        backLabel="Back to settings"
        onBack={() => navigate('/profile/settings')}
      />

      <div className="feedback-body">
        <p className="feedback-lead">
          Tell us what you like, what&apos;s confusing, or what we should build next.
        </p>

        <section className="settings-section" aria-labelledby="feedback-identity-heading">
          <h2 id="feedback-identity-heading" className="settings-section__label">
            Identity
          </h2>
          <div className="feedback-toggle-card">
            <label className="feedback-toggle">
              <span className="feedback-toggle__text">
                <span className="feedback-toggle__title">Submit anonymously</span>
                <span className="feedback-toggle__hint">
                  We won&apos;t attach your name or email to this message.
                </span>
              </span>
              <input
                type="checkbox"
                className="feedback-toggle__input"
                checked={isAnonymous}
                onChange={(event) => setIsAnonymous(event.target.checked)}
                disabled={busy}
              />
              <span className="feedback-toggle__switch" aria-hidden />
            </label>
          </div>
        </section>

        <section className="settings-section" aria-labelledby="feedback-message-heading">
          <h2 id="feedback-message-heading" className="settings-section__label">
            Your feedback
          </h2>
          <div className="feedback-field-card">
            <textarea
              className="feedback-textarea"
              placeholder="What's on your mind?"
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              rows={6}
              maxLength={4000}
              disabled={busy}
            />
            <p className="feedback-char-count">{message.length}/4000</p>
          </div>
        </section>

        <section className="settings-section" aria-labelledby="feedback-images-heading">
          <h2 id="feedback-images-heading" className="settings-section__label">
            Screenshots
          </h2>
          <div className="feedback-field-card feedback-field-card--images">
            {previews.length > 0 ? (
              <ul className="feedback-image-list">
                {previews.map((src, index) => (
                  <li key={src}>
                    <div className="feedback-image-thumb">
                      <img src={src} alt="" decoding="async" />
                      <button
                        type="button"
                        className="feedback-image-remove"
                        aria-label="Remove image"
                        onClick={() => removeFile(index)}
                        disabled={busy}
                      >
                        <X size={14} strokeWidth={2.5} />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            ) : null}
            {files.length < MAX_FEEDBACK_IMAGES ? (
              <>
                <button
                  type="button"
                  className="feedback-add-images"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={busy}
                >
                  <ImagePlus size={18} strokeWidth={2} />
                  Add images
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  multiple
                  className="feedback-file-input"
                  onChange={(event) => {
                    addFiles(event.target.files)
                    event.target.value = ''
                  }}
                />
              </>
            ) : null}
          </div>
          <p className="settings-section__footnote">
            Up to {MAX_FEEDBACK_IMAGES} images, {MAX_FEEDBACK_IMAGE_MB} MB each.
          </p>
        </section>

        {error ? <p className="feedback-banner feedback-banner--error">{error}</p> : null}

        <button
          type="button"
          className="feedback-submit"
          disabled={busy || message.trim().length < 1}
          onClick={() => void handleSubmit()}
        >
          {busy ? 'Sending…' : 'Submit feedback'}
        </button>
      </div>
    </main>
  )
}