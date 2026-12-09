import { useEffect, useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { Users, Link2, ChevronRight } from 'lucide-react'
import { JoinLobbyModal } from '../components/JoinLobbyModal'
import { formatLobbyCodeInput, loadActiveLobby } from '../utils/lobby'

const homeHeroUrl = `${import.meta.env.BASE_URL}ehwhere_home_page.png`

type HomeLocationState = {
  joinLobby?: boolean
  joinCode?: string
}

export function HomePage() {
  const navigate = useNavigate()
  const location = useLocation()
  const [joinOpen, setJoinOpen] = useState(false)
  const [joinInitialCode, setJoinInitialCode] = useState('')

  const state = location.state as HomeLocationState | null
  const activeLobby = state?.joinLobby ? null : loadActiveLobby()

  useEffect(() => {
    const state = location.state as HomeLocationState | null
    if (!state?.joinLobby) return

    setJoinOpen(true)
    setJoinInitialCode(state.joinCode ? formatLobbyCodeInput(state.joinCode) : '')
    navigate('.', { replace: true, state: null })
  }, [location.state, navigate])

  if (activeLobby) {
    return <Navigate to="/lobby" replace state={activeLobby} />
  }

  function openJoinModal(code = '') {
    setJoinInitialCode(code)
    setJoinOpen(true)
  }

  return (
    <main className="screen screen--home screen--with-nav">
      <img
        className="home-hero"
        src={homeHeroUrl}
        alt="Eh Where? — Guess the location in Singapore"
        decoding="async"
      />

      <div className="menu-list home-menu">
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
          onClick={() => openJoinModal()}
        >
          <span className="menu-card__icon menu-card__icon--mint">
            <Link2 size={20} strokeWidth={2} />
          </span>
          <span className="menu-card__body">
            <p className="menu-card__title">Join Game</p>
            <p className="menu-card__desc">Enter a lobby code to play</p>
          </span>
          <ChevronRight className="menu-card__chevron" size={20} strokeWidth={2} />
        </button>
      </div>

      <JoinLobbyModal
        open={joinOpen}
        initialCode={joinInitialCode}
        onClose={() => setJoinOpen(false)}
      />
    </main>
  )
}