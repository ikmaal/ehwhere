import { useEffect, useLayoutEffect, useRef, useState } from 'react'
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
  const rootRef = useRef<HTMLDivElement>(null)
  const hitRef = useRef<HTMLButtonElement>(null)
  const peekRef = useRef<HTMLDivElement>(null)
  const ignoreOutsideUntilRef = useRef(0)

  const isSelf = Boolean(user?.id && user.id === profile.userId)

  const syncPeekPosition = () => {
    const hit = hitRef.current
    const peek = peekRef.current
    if (!hit || !peek) return false
    const rect = hit.getBoundingClientRect()
    peek.style.top = `${Math.round(rect.bottom)}px`
    peek.style.left = `${Math.round(rect.left + rect.width / 2)}px`
    return true
  }

  useLayoutEffect(() => {
    if (!peekOpen) return

    const peek = peekRef.current
    if (peek) peek.style.visibility = 'hidden'
    syncPeekPosition()
    if (peek) peek.style.visibility = 'visible'

    let scrollRaf = 0
    const onResize = () => {
      syncPeekPosition()
    }
    const onScroll = () => {
      cancelAnimationFrame(scrollRaf)
      scrollRaf = requestAnimationFrame(() => {
        syncPeekPosition()
      })
    }

    window.addEventListener('resize', onResize)
    window.addEventListener('scroll', onScroll, true)
    return () => {
      cancelAnimationFrame(scrollRaf)
      window.removeEventListener('resize', onResize)
      window.removeEventListener('scroll', onScroll, true)
    }
  }, [peekOpen])

  useEffect(() => {
    if (!peekOpen) return

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setPeekOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)

    const onDocumentPointerDown = (event: PointerEvent) => {
      if (event.timeStamp < ignoreOutsideUntilRef.current) return
      const target = event.target
      if (!(target instanceof Node)) return
      if (rootRef.current?.contains(target)) return
      if (peekRef.current?.contains(target)) return
      setPeekOpen(false)
    }

    const attachTimer = window.setTimeout(() => {
      document.addEventListener('pointerdown', onDocumentPointerDown, true)
    }, 0)

    return () => {
      window.clearTimeout(attachTimer)
      window.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('pointerdown', onDocumentPointerDown, true)
    }
  }, [peekOpen])

  const togglePeek = () => {
    setPeekOpen((open) => {
      const next = !open
      if (next) {
        ignoreOutsideUntilRef.current = performance.now() + 320
      }
      return next
    })
  }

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
        onPointerDown={(event) => {
          event.stopPropagation()
        }}
        onClick={(event) => {
          event.stopPropagation()
          togglePeek()
        }}
      >
        <UserAvatar
          className={className}
          avatarUrl={profile.avatarUrl}
          useIconFallback={useIconFallback}
          iconSize={iconSize}
        />
      </button>
      {peekOpen
        ? createPortal(
            <div
              ref={peekRef}
              className="user-profile-avatar-trigger__peek"
              role="presentation"
            >
              <button
                type="button"
                className="user-profile-avatar-trigger__peek-btn"
                onPointerDown={(event) => {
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