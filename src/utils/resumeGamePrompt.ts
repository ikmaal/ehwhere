const DISMISS_PREFIX = 'ehwhere.dismissedResumeGame:'

export function isResumeGameDismissed(lobbyCode: string): boolean {
  try {
    return sessionStorage.getItem(`${DISMISS_PREFIX}${lobbyCode}`) === '1'
  } catch {
    return false
  }
}

export function dismissResumeGamePrompt(lobbyCode: string) {
  try {
    sessionStorage.setItem(`${DISMISS_PREFIX}${lobbyCode}`, '1')
  } catch {
    // ignore
  }
}

export function clearResumeGameDismissal(lobbyCode: string) {
  try {
    sessionStorage.removeItem(`${DISMISS_PREFIX}${lobbyCode}`)
  } catch {
    // ignore
  }
}