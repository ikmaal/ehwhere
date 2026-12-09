import { User } from 'lucide-react'

type UserAvatarProps = {
  avatarUrl?: string | null
  useIconFallback?: boolean
  className?: string
  iconSize?: number
}

export function UserAvatar({
  avatarUrl,
  useIconFallback = false,
  className = '',
  iconSize = 26,
}: UserAvatarProps) {
  const classes = className.trim()

  if (avatarUrl && !useIconFallback) {
    return <img className={classes} src={avatarUrl} alt="" decoding="async" />
  }

  return (
    <span className={`user-avatar-icon${classes ? ` ${classes}` : ''}`} aria-hidden>
      <User size={iconSize} strokeWidth={2} />
    </span>
  )
}