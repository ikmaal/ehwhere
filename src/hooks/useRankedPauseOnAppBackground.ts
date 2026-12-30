import { useEffect, useRef } from 'react'
import { pauseVsMatch } from '../utils/vsMatchmakingApi'

/** Pauses a live ranked match when the player leaves the app or unmounts the game UI. */
export function useRankedPauseOnAppBackground(options: {
  enabled: boolean
  lobbyCode: string | undefined
  isFinished: boolean
}) {
  const { enabled, lobbyCode, isFinished } = options
  const finishedRef = useRef(isFinished)
  const codeRef = useRef(lobbyCode)

  finishedRef.current = isFinished
  codeRef.current = lobbyCode

  const requestPause = () => {
    const code = codeRef.current
    if (!code || finishedRef.current) return
    void pauseVsMatch(code)
  }

  useEffect(() => {
    if (!enabled || !lobbyCode) return

    const onVisibility = () => {
      if (document.visibilityState === 'hidden') requestPause()
    }

    const onPageHide = () => requestPause()

    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('pagehide', onPageHide)

    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('pagehide', onPageHide)
      requestPause()
    }
  }, [enabled, lobbyCode])
}