export const GAME_MODE_CLASSIC = 'Classic'
export const GAME_MODE_TIME_PRESSURE = 'Time Pressure'

export const GAME_MODES = [GAME_MODE_CLASSIC, GAME_MODE_TIME_PRESSURE] as const

export type GameMode = (typeof GAME_MODES)[number]

export function isTimePressureMode(gameMode: string): boolean {
  return gameMode === GAME_MODE_TIME_PRESSURE
}

export const GAME_MODE_HINTS: Record<GameMode, string> = {
  [GAME_MODE_CLASSIC]: 'Accuracy only — max 5,000 pts per round',
  [GAME_MODE_TIME_PRESSURE]: 'Faster guesses earn a speed bonus on top of accuracy',
}