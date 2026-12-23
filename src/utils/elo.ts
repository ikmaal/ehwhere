const DEFAULT_K = 32

export function eloExpected(selfRating: number, opponentRating: number): number {
  return 1 / (1 + 10 ** ((opponentRating - selfRating) / 400))
}

/** FIDE-style rating change (K=32 by default). */
export function eloDelta(
  selfRating: number,
  opponentRating: number,
  score: 0 | 0.5 | 1,
  k = DEFAULT_K,
): number {
  const expected = eloExpected(selfRating, opponentRating)
  return Math.round(k * (score - expected))
}

export function eloAfter(
  selfRating: number,
  opponentRating: number,
  score: 0 | 0.5 | 1,
  k = DEFAULT_K,
): number {
  return Math.max(0, selfRating + eloDelta(selfRating, opponentRating, score, k))
}

export { DEFAULT_K as ELO_K_FACTOR }