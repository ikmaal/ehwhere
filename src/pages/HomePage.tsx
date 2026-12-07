import { useNavigate } from 'react-router-dom'
import { MapPin, Users, Play, ChevronRight } from 'lucide-react'

export function HomePage() {
  const navigate = useNavigate()

  return (
    <main className="screen screen--with-nav screen--centered">
      <div className="home-logo">
        <MapPin size={32} strokeWidth={2} />
      </div>
      <h1 className="home-title">Eh Where?</h1>
      <p className="home-subtitle">Guess the location in Singapore</p>

      <div className="menu-list">
        <button
          type="button"
          className="menu-card"
          onClick={() => navigate('/1v1')}
        >
          <span className="menu-card__icon">
            <Users size={22} strokeWidth={2} />
          </span>
          <span className="menu-card__body">
            <p className="menu-card__title">1v1</p>
            <p className="menu-card__desc">Challenge a friend</p>
          </span>
          <ChevronRight className="menu-card__chevron" size={20} />
        </button>

        <button
          type="button"
          className="menu-card"
          onClick={() => navigate('/solo')}
        >
          <span className="menu-card__icon">
            <Play size={20} strokeWidth={2} />
          </span>
          <span className="menu-card__body">
            <p className="menu-card__title">Solo Play</p>
            <p className="menu-card__desc">Test your SG knowledge</p>
          </span>
          <ChevronRight className="menu-card__chevron" size={20} />
        </button>
      </div>
    </main>
  )
}