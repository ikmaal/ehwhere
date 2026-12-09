type RoundScoreDisplayProps = {
  basePoints: number
  speedBonus?: number
  suffix?: string
  /** modal = compact header; sheet = larger result sheet */
  variant?: 'modal' | 'sheet'
}

export function RoundScoreDisplay({
  basePoints,
  speedBonus = 0,
  suffix,
  variant = 'modal',
}: RoundScoreDisplayProps) {
  const showSpeed = speedBonus > 0
  const rootClass =
    variant === 'sheet' ? 'game-score-reveal game-score-reveal--sheet' : 'game-score-reveal'

  return (
    <div className={rootClass}>
      <p className="game-score-reveal__main">
        {basePoints.toLocaleString()} points
        {suffix ? <span className="game-score-reveal__suffix">{suffix}</span> : null}
      </p>
      {showSpeed ? (
        <p className="game-score-reveal__speed">
          +{speedBonus.toLocaleString()} speed bonus
        </p>
      ) : null}
    </div>
  )
}