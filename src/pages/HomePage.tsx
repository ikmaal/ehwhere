import { useEffect } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { Users, Link2, ChevronRight, UserRound } from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import { isRegisteredUser } from '../utils/auth'
import { AppImage } from '../components/AppImage'
import { formatLobbyCodeInput, loadActiveLobby } from '../utils/lobby'
import { assetUrl } from '../utils/assetUrl'

const homeHeroUrl = assetUrl('ehwhere_home_page.jpg')

type HomeLocationState = {
  joinLobby?: boolean
  joinCode?: string
  /** After leaving a live game — show the menu instead of resuming the lobby. */
  stayOnHome?: boolean
}

export function HomePage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { user } = useAuth()

  const state = location.state as HomeLocationState | null
  const activeLobby = state?.joinLobby || state?.stayOnHome ? null : loadActiveLobby()

  useEffect(() => {
    const state = location.state as HomeLocationState | null
    if (!state?.joinLobby) return

    const joinCode = state.joinCode ? formatLobbyCodeInput(state.joinCode) : undefined
    navigate(joinCode ? `/join-lobby?code=${encodeURIComponent(joinCode)}` : '/join-lobby', {
      replace: true,
      state: joinCode ? { joinCode } : null,
    })
  }, [location.state, navigate])

  if (activeLobby) {
    return <Navigate to="/lobby" replace state={activeLobby} />
  }

  return (
    <main className="screen screen--home screen--with-nav">
      <AppImage
        className="home-hero"
        src={homeHeroUrl}
        alt="Eh Where? — Guess the location in Singapore"
        priority
      />

      <div className="menu-list home-menu">
        <button
          type="button"
          className="menu-card menu-card--home"
          onClick={() => {
            if (!isRegisteredUser(user)) {
              navigate('/profile/sign-up', { state: { from: '/solo' } })
              return
            }
            navigate('/solo')
          }}
        >
          <span className="menu-card__icon menu-card__icon--mint">
            <UserRound size={22} strokeWidth={2} />
          </span>
          <span className="menu-card__body">
            <p className="menu-card__title">Solo Play</p>
            <p className="menu-card__desc">Get to the top of the leaderboard!</p>
          </span>
          <ChevronRight className="menu-card__chevron" size={20} strokeWidth={2} />
        </button>

        <button
          type="button"
          className="menu-card menu-card--home"
          onClick={() => navigate('/create-lobby')}
        >
          <span className="menu-card__icon menu-card__icon--mint">
            <Users size={22} strokeWidth={2} />
          </span>
          <span className="menu-card__body">
            <p className="menu-card__title">Create Lobby</p>
            <p className="menu-card__desc">Play with up to 5 friends</p>
          </span>
          <ChevronRight className="menu-card__chevron" size={20} strokeWidth={2} />
        </button>

        <button
          type="button"
          className="menu-card menu-card--home"
          onClick={() => navigate('/join-lobby')}
        >
          <span className="menu-card__icon menu-card__icon--mint">
            <Link2 size={20} strokeWidth={2} />
          </span>
          <span className="menu-card__body">
            <p className="menu-card__title">Join Game</p>
            <p className="menu-card__desc">Browse lobbies or enter a code</p>
          </span>
          <ChevronRight className="menu-card__chevron" size={20} strokeWidth={2} />
        </button>
      </div>
    </main>
  )
}