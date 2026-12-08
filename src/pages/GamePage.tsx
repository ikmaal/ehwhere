import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { ArrowLeft, MapPin, Timer } from 'lucide-react'
import 'leaflet/dist/leaflet.css'
import { GameGuessModal } from '../components/game/GameGuessModal'
import type { LatLngGuess } from '../components/game/GameGuessMap'
import { GameStreetView } from '../components/game/GameStreetView'
import type { SingaporeLocation } from '../data/singaporeLocations'
import { distanceMeters, formatDistance, scoreFromDistance } from '../utils/geo'
import {
  loadActiveGame,
  pickRoundLocations,
  saveActiveGame,
  type GameNavigationState,
} from '../utils/game'

type RoundResult = {
  location: SingaporeLocation
  guess: LatLngGuess | null
  distanceM: number
  points: number
}

function useGameConfig(): GameNavigationState | null {
  const location = useLocation()
  return useMemo(() => {
    const fromNav = location.state as GameNavigationState | null | undefined
    if (fromNav?.rounds) {
      saveActiveGame(fromNav)
      return fromNav
    }
    return loadActiveGame()
  }, [location.state])
}

export function GamePage() {
  const navigate = useNavigate()
  const config = useGameConfig()

  const roundLocations = useMemo(
    () => (config ? pickRoundLocations(config.rounds) : []),
    [config],
  )

  const [roundIndex, setRoundIndex] = useState(0)
  const [totalScore, setTotalScore] = useState(0)
  const [guess, setGuess] = useState<LatLngGuess | null>(null)
  const [guessModalOpen, setGuessModalOpen] = useState(false)
  const [phase, setPhase] = useState<'playing' | 'result' | 'finished'>('playing')
  const [roundResult, setRoundResult] = useState<RoundResult | null>(null)
  const [timeLeft, setTimeLeft] = useState(() => (config?.timeMinutes ?? 3) * 60)
  const [results, setResults] = useState<RoundResult[]>([])

  const currentLocation = roundLocations[roundIndex] ?? null
  const totalRounds = roundLocations.length
  const guessRef = useRef<LatLngGuess | null>(null)
  const roundEndingRef = useRef(false)

  guessRef.current = guess

  const finishRound = useCallback(
    (nextGuess: LatLngGuess | null) => {
      if (!currentLocation || roundEndingRef.current) return
      roundEndingRef.current = true
      setGuessModalOpen(true)
      const distanceM = nextGuess
        ? distanceMeters(
            currentLocation.lat,
            currentLocation.lng,
            nextGuess.lat,
            nextGuess.lng,
          )
        : Number.POSITIVE_INFINITY
      const points = nextGuess ? scoreFromDistance(distanceM) : 0
      const result: RoundResult = {
        location: currentLocation,
        guess: nextGuess,
        distanceM,
        points,
      }
      setRoundResult(result)
      setResults((prev) => [...prev, result])
      setTotalScore((score) => score + points)
      setPhase('result')
    },
    [currentLocation],
  )

  useEffect(() => {
    if (phase !== 'playing' || !config) return
    roundEndingRef.current = false
    setGuess(null)
    setGuessModalOpen(false)
    setTimeLeft(config.timeMinutes * 60)
  }, [roundIndex, phase, config])

  useEffect(() => {
    if (phase !== 'playing') return
    const timer = window.setInterval(() => {
      setTimeLeft((seconds) => {
        if (seconds <= 1) {
          window.clearInterval(timer)
          finishRound(guessRef.current)
          return 0
        }
        return seconds - 1
      })
    }, 1000)
    return () => window.clearInterval(timer)
  }, [phase, roundIndex, finishRound])

  if (!config || totalRounds === 0) {
    return <Navigate to="/create-lobby" replace />
  }

  const minutes = Math.floor(timeLeft / 60)
  const seconds = String(timeLeft % 60).padStart(2, '0')

  function handleSubmitGuess() {
    if (!guess || phase !== 'playing') return
    finishRound(guess)
  }

  function handleNextRound() {
    setGuessModalOpen(false)
    const isLast = roundIndex >= totalRounds - 1
    if (isLast) {
      setPhase('finished')
      return
    }
    setRoundIndex((index) => index + 1)
    setGuess(null)
    setRoundResult(null)
    setPhase('playing')
  }

  function openGuessModal() {
    if (phase !== 'playing') return
    setGuessModalOpen(true)
  }

  return (
    <div className="phone phone--game">
      <main className="screen screen--game">
        <header className="game-hud">
          <button
            type="button"
            className="game-hud__btn"
            aria-label="Leave game"
            onClick={() => navigate('/lobby')}
          >
            <ArrowLeft size={20} strokeWidth={2} />
          </button>
          <span className="game-hud__round">
            Round {Math.min(roundIndex + 1, totalRounds)} / {totalRounds}
          </span>
          <span className="game-hud__score">{totalScore.toLocaleString()} pts</span>
          {phase === 'playing' ? (
            <span className="game-hud__timer">
              <Timer size={16} strokeWidth={2} />
              {minutes}:{seconds}
            </span>
          ) : null}
        </header>

        {phase !== 'finished' && currentLocation ? (
          <div className="game-play">
            <GameStreetView location={currentLocation} />
            {phase === 'playing' ? (
              <div className="game-guess-bar">
                <button type="button" className="game-guess-bar__btn" onClick={openGuessModal}>
                  <MapPin size={18} strokeWidth={2} />
                  Guess
                </button>
              </div>
            ) : null}
          </div>
        ) : null}

        <GameGuessModal
          key={`round-map-${roundIndex}`}
          open={guessModalOpen && phase !== 'finished'}
          guess={phase === 'result' ? (roundResult?.guess ?? null) : guess}
          actual={
            phase === 'result' && currentLocation
              ? { lat: currentLocation.lat, lng: currentLocation.lng }
              : null
          }
          onGuess={setGuess}
          onClose={() => setGuessModalOpen(false)}
          onSubmit={handleSubmitGuess}
          readOnly={phase === 'result'}
          pointsLabel={
            phase === 'result' && roundResult
              ? `${roundResult.points.toLocaleString()} points`
              : null
          }
          distanceLabel={
            phase === 'result' && roundResult
              ? roundResult.guess
                ? formatDistance(roundResult.distanceM)
                : 'No guess — time ran out'
              : null
          }
          locationLabel={phase === 'result' ? roundResult?.location.label : null}
          onNextRound={phase === 'result' ? handleNextRound : undefined}
          nextRoundLabel={roundIndex >= totalRounds - 1 ? 'See results' : 'Next round'}
        />

        {phase === 'result' && roundResult ? (
          <div className="game-result-sheet" role="dialog" aria-modal="true">
            <h2 className="game-result-sheet__title">
              {roundResult.points.toLocaleString()} points
            </h2>
            <p className="game-result-sheet__meta">
              {roundResult.guess
                ? formatDistance(roundResult.distanceM)
                : 'No guess — time ran out'}
            </p>
            <p className="game-result-sheet__label">{roundResult.location.label}</p>
            {!guessModalOpen ? (
              <button
                type="button"
                className="game-result-sheet__map-btn"
                onClick={() => setGuessModalOpen(true)}
              >
                View on map
              </button>
            ) : null}
            <button type="button" className="game-result-sheet__next" onClick={handleNextRound}>
              {roundIndex >= totalRounds - 1 ? 'See results' : 'Next round'}
            </button>
          </div>
        ) : null}

        {phase === 'finished' ? (
          <section className="game-finish">
            <h1 className="game-finish__title">Game over</h1>
            <p className="game-finish__score">{totalScore.toLocaleString()} points</p>
            <ul className="game-finish__list">
              {results.map((result, index) => (
                <li key={result.location.id}>
                  <span>Round {index + 1}</span>
                  <span>{result.points.toLocaleString()} pts</span>
                </li>
              ))}
            </ul>
            <button type="button" className="game-finish__btn" onClick={() => navigate('/lobby')}>
              Back to lobby
            </button>
            <button
              type="button"
              className="game-finish__btn game-finish__btn--primary"
              onClick={() => navigate('/')}
            >
              Home
            </button>
          </section>
        ) : null}
      </main>
    </div>
  )
}