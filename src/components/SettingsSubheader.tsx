import { ChevronLeft } from 'lucide-react'
import type { ReactNode } from 'react'

type SettingsSubheaderProps = {
  title: string
  onBack: () => void
  backLabel: string
  trailing?: ReactNode
}

export function SettingsSubheader({
  title,
  onBack,
  backLabel,
  trailing,
}: SettingsSubheaderProps) {
  return (
    <header className="settings-header">
      <button
        type="button"
        className="settings-header__btn"
        aria-label={backLabel}
        onClick={onBack}
      >
        <ChevronLeft size={22} strokeWidth={2} />
      </button>
      {title ? (
        <h1 className="settings-header__title">{title}</h1>
      ) : (
        <span className="settings-header__title" aria-hidden />
      )}
      {trailing ?? <span className="settings-header__spacer" aria-hidden />}
    </header>
  )
}