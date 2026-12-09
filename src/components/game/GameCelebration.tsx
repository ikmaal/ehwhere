import { useMemo, type CSSProperties } from 'react'

const CONFETTI_COLORS = ['#22c55e', '#3b82f6', '#f59e0b', '#ec4899', '#eab308', '#1e3a5f', '#f97316']
const FIREWORK_COLORS = ['#fbbf24', '#34d399', '#60a5fa', '#f472b6']

type ConfettiPiece = {
  id: number
  left: number
  delay: number
  duration: number
  color: string
  tilt: number
  size: number
}

type FireworkBurst = {
  id: number
  left: number
  top: number
  delay: number
  color: string
}

function pseudoRandom(seed: number): number {
  const x = Math.sin(seed * 12.9898) * 43758.5453
  return x - Math.floor(x)
}

export function GameCelebration() {
  const confetti = useMemo<ConfettiPiece[]>(() => {
    return Array.from({ length: 36 }, (_, id) => ({
      id,
      left: pseudoRandom(id * 1.7) * 100,
      delay: pseudoRandom(id * 2.3) * 2.5,
      duration: 2.8 + pseudoRandom(id * 3.1) * 2.2,
      color: CONFETTI_COLORS[id % CONFETTI_COLORS.length]!,
      tilt: pseudoRandom(id * 4.9) * 360,
      size: 6 + Math.floor(pseudoRandom(id * 5.5) * 6),
    }))
  }, [])

  const fireworks = useMemo<FireworkBurst[]>(() => {
    return [
      { id: 0, left: 18, top: 22, delay: 0, color: FIREWORK_COLORS[0]! },
      { id: 1, left: 78, top: 18, delay: 0.9, color: FIREWORK_COLORS[1]! },
      { id: 2, left: 52, top: 12, delay: 1.7, color: FIREWORK_COLORS[2]! },
      { id: 3, left: 32, top: 28, delay: 2.4, color: FIREWORK_COLORS[3]! },
    ]
  }, [])

  return (
    <div className="game-celebration" aria-hidden>
      {fireworks.map((burst) => (
        <div
          key={burst.id}
          className="game-celebration__firework"
          style={
            {
              left: `${burst.left}%`,
              top: `${burst.top}%`,
              '--fw-delay': `${burst.delay}s`,
              '--fw-color': burst.color,
            } as CSSProperties
          }
        >
          {Array.from({ length: 10 }, (_, spark) => (
            <span
              key={spark}
              className="game-celebration__spark"
              style={{ '--spark-i': spark } as CSSProperties}
            />
          ))}
        </div>
      ))}
      {confetti.map((piece) => (
        <span
          key={piece.id}
          className="game-celebration__confetti"
          style={
            {
              left: `${piece.left}%`,
              width: `${piece.size}px`,
              height: `${piece.size * 1.35}px`,
              backgroundColor: piece.color,
              animationDelay: `${piece.delay}s`,
              animationDuration: `${piece.duration}s`,
              '--tilt': `${piece.tilt}deg`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  )
}