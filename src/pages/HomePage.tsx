import { useNavigate } from 'react-router-dom'
import { Users, Link2, ChevronRight } from 'lucide-react'

const homeHeroUrl = `${import.meta.env.BASE_URL}ehwhere_home_page.png`

export function HomePage() {
  const navigate = useNavigate()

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
          onClick={() => navigate('/1v1')}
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
    </main>
  )
}