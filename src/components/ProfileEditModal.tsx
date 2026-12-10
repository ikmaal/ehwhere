import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import type { User } from '@supabase/supabase-js'
import { Camera, User as UserIcon } from 'lucide-react'
import { ProfileGifPicker } from './ProfileGifPicker'
import { formatAuthError, getAvatarUrl, getDisplayName } from '../utils/auth'
import { isLikelyGifAvatarUrl, type GifAvatarOption } from '../utils/giphy'
import { MAX_AVATAR_BYTES, MAX_AVATAR_MB, saveUserProfile } from '../utils/profile'

const defaultAvatarUrl = `${import.meta.env.BASE_URL}ehwhere_icon.jpg`

type AvatarMode = 'photo' | 'gif'

type ProfileEditModalProps = {
  user: User
  onClose: () => void
  onSaved: () => void
}

export function ProfileEditModal({ user, onClose, onSaved }: ProfileEditModalProps) {
  const titleId = useId()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const initialAvatarUrl = getAvatarUrl(user)
  const [displayName, setDisplayName] = useState(() => getDisplayName(user))
  const [avatarMode, setAvatarMode] = useState<AvatarMode>(() =>
    isLikelyGifAvatarUrl(initialAvatarUrl) ? 'gif' : 'photo',
  )
  const [avatarFile, setAvatarFile] = useState<File | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [selectedGifUrl, setSelectedGifUrl] = useState<string | null>(() =>
    isLikelyGifAvatarUrl(initialAvatarUrl) ? initialAvatarUrl : null,
  )
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const currentAvatar =
    avatarMode === 'gif'
      ? (selectedGifUrl ?? initialAvatarUrl ?? defaultAvatarUrl)
      : (previewUrl ?? initialAvatarUrl ?? defaultAvatarUrl)

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl)
      }
    }
  }, [previewUrl])

  function handlePickPhoto() {
    if (avatarMode !== 'photo') return
    fileInputRef.current?.click()
  }

  function handleFileChange(fileList: FileList | null) {
    const file = fileList?.[0]
    if (!file) return

    setError(null)

    if (file.size > MAX_AVATAR_BYTES) {
      setError(formatAuthError(`Image must be ${MAX_AVATAR_MB} MB or smaller.`))
      return
    }

    if (previewUrl) {
      URL.revokeObjectURL(previewUrl)
    }
    setAvatarFile(file)
    setPreviewUrl(URL.createObjectURL(file))
    setSelectedGifUrl(null)
  }

  function handleSelectGif(gif: GifAvatarOption) {
    setError(null)
    setSelectedGifUrl(gif.avatarUrl)
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl)
      setPreviewUrl(null)
    }
    setAvatarFile(null)
  }

  function switchAvatarMode(next: AvatarMode) {
    setAvatarMode(next)
    setError(null)
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)

    if (avatarMode === 'gif' && !selectedGifUrl) {
      setError('Pick a GIF or switch back to Photo.')
      return
    }

    setBusy(true)

    const { error: saveError } = await saveUserProfile(
      user.id,
      displayName,
      avatarMode === 'photo' ? avatarFile : null,
      avatarMode === 'gif' ? selectedGifUrl : null,
    )
    setBusy(false)

    if (saveError) {
      setError(formatAuthError(saveError))
      return
    }

    onSaved()
    onClose()
  }

  return (
    <div className="profile-edit-backdrop" role="presentation" onClick={onClose}>
      <div
        className={`profile-edit-modal${avatarMode === 'gif' ? ' profile-edit-modal--gif' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(event) => event.stopPropagation()}
      >
        <h2 id={titleId} className="profile-edit-modal__title">
          Edit profile
        </h2>

        <form className="profile-edit-form" onSubmit={handleSubmit}>
          <div
            className="profile-edit-avatar-mode"
            role="tablist"
            aria-label="Avatar type"
          >
            <button
              type="button"
              role="tab"
              aria-selected={avatarMode === 'photo'}
              className={`profile-edit-avatar-mode__btn${avatarMode === 'photo' ? ' profile-edit-avatar-mode__btn--active' : ''}`}
              onClick={() => switchAvatarMode('photo')}
              disabled={busy}
            >
              Photo
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={avatarMode === 'gif'}
              className={`profile-edit-avatar-mode__btn${avatarMode === 'gif' ? ' profile-edit-avatar-mode__btn--active' : ''}`}
              onClick={() => switchAvatarMode('gif')}
              disabled={busy}
            >
              GIF
            </button>
          </div>

          {avatarMode === 'photo' ? (
            <>
              <button
                type="button"
                className="profile-edit-avatar-btn"
                onClick={handlePickPhoto}
                disabled={busy}
                aria-label="Change profile picture"
              >
                <img className="profile-edit-avatar-btn__img" src={currentAvatar} alt="" />
                <span className="profile-edit-avatar-btn__badge">
                  <Camera size={16} strokeWidth={2} />
                </span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="profile-edit-file-input"
                onChange={(event) => handleFileChange(event.target.files)}
              />
            </>
          ) : (
            <>
              <p className="profile-edit-gif-lead">Pick a GIF that represents you</p>
              <ProfileGifPicker
                selectedUrl={selectedGifUrl}
                onSelect={handleSelectGif}
                disabled={busy}
              />
            </>
          )}

          <label className="profile-edit-field">
            <UserIcon className="profile-edit-field__icon" size={18} strokeWidth={2} />
            <input
              type="text"
              name="displayName"
              placeholder="Display name"
              value={displayName}
              onChange={(event) => setDisplayName(event.target.value)}
              autoComplete="nickname"
              disabled={busy}
              required
              minLength={2}
              maxLength={32}
            />
          </label>

          {error ? <p className="sign-in-banner sign-in-banner--error">{error}</p> : null}

          <div className="profile-edit-actions">
            <button
              type="button"
              className="profile-edit-actions__cancel"
              onClick={onClose}
              disabled={busy}
            >
              Cancel
            </button>
            <button type="submit" className="profile-edit-actions__save" disabled={busy}>
              {busy ? 'Saving…' : 'Save'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}