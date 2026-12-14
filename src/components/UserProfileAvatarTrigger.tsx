import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { UserAvatar } from './UserAvatar'
import { useAuth } from '../contexts/AuthContext'
import { usePublicProfile } from '../contexts/PublicProfileContext'

export type UserProfilePreview = {
  userId: string
  displayName: string
  avatarUrl: string | null
}

type UserProfileAvatarTriggerProps = {
  profile: UserProfilePreview
  className?: string
  wrapClassName?: string
  iconSize?: number
  useIconFallback?: boolean
}

export function UserProfileAvatarTrigger({
  profile,
  className = '',
  wrapClassName = '',
  iconSize,
  useIconFallback,
}: UserProfileAvatarTriggerProps) {
  const { user } = useAuth()
  const { openPublicProfile } = usePublicProfile()
  const [peekOpen, setPeekOpen] = useState(false)
  const [peekStyle, setPeekStyle] = useState<CSSProperties | null>(null)
  const rootRef = useRef<HTMLDivElement>(null)
  const hitRef = useRef<HTMLButtonElement>(null)
  const peekRef = useRef<HTMLDivElement>(null)

  const isSelf = Boolean(user?.id && user.id === profile.userId)

  useEffect(() => {
    if (!peekOpen) return
    const onPointerDown = (event: MouseEvent | TouchEvent) => {
      const target = event.target
      if (!(target instanceof Node)) return
      if (rootRef.current?.contains(target)) return
      if (peekRef.current?.contains(target)) return
      setPeekOpen(false)
    }
    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('touchstart', onPointerDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('touchstart', onPointerDown)
    }
  }, [peekOpen])

  useEffect(() => {
    if (!peekOpen) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setPeekOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [peekOpen])

  const updatePeekPosition = () => {
    const el = hitRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    setPeekStyle({
      position: 'fixed',
      top: rect.bottom + 6,
      left: rect.left + rect.width / 2,
      transform: 'translateX(-50%)',
      zIndex: 55,
    })
  }

  useLayoutEffect(() => {
    if (!peekOpen) {
      setPeekStyle(null)
      return
    }
    updatePeekPosition()
    window.addEventListener('resize', updatePeekPosition)
    window.addEventListener('scroll', updatePeekPosition, true)
    return () => {
      window.removeEventListener('resize', updatePeekPosition)
      window.removeEventListener('scroll', updatePeekPosition, true)
    }
  }, [peekOpen])

  if (isSelf) {
    return (
      <UserAvatar
        className={className}
        avatarUrl={profile.avatarUrl}
        useIconFallback={useIconFallback}
        iconSize={iconSize}
      />
    )
  }

  return (
    <div
      ref={rootRef}
      className={`user-profile-avatar-trigger${wrapClassName ? ` ${wrapClassName}` : ''}`}
    >
      <button
        ref={hitRef}
        type="button"
        className="user-profile-avatar-trigger__hit"
        aria-label={`${profile.displayName} profile`}
        aria-expanded={peekOpen}
        aria-haspopup="dialog"
        onClick={() => setPeekOpen((open) => !open)}
      >
        <UserAvatar
          className={className}
          avatarUrl={profile.avatarUrl}
          useIconFallback={useIconFallback}
          iconSize={iconSize}
        />
      </button>
      {peekOpen && peekStyle
        ? createPortal(
            <div
              ref={peekRef}
              className="user-profile-avatar-trigger__peek"
              style={peekStyle}
              role="presentation"
            >
              <button
                type="button"
                className="user-profile-avatar-trigger__peek-btn"
                onPointerDown={(event) => {
                  event.preventDefault()
                  event.stopPropagation()
                }}
                onClick={(event) => {
                  event.preventDefault()
                  event.stopPropagation()
                  setPeekOpen(false)
                  window.setTimeout(() => openPublicProfile(profile), 0)
                }}
              >
                View Profile
              </button>
            </div>,
            document.body,
          )
        : null}
    </div>
  )
}