import { useNavigate } from 'react-router-dom'
import { ArrowLeft, Plus, Link2 } from 'lucide-react'
export function OneVsOnePage() {
  const navigate = useNavigate()

  return (
    <div className="phone">
      <div className="phone__scroll">
        <main className="screen screen--centered">
          <header className="top-bar">
            <button
              type="button"
              className="top-bar__back"
              onClick={() => navigate('/home')}
              aria-label="Back"
            >
              <ArrowLeft size={22} />
            </button>
            <span className="top-bar__title">1v1</span>
          </header>

          <div className="vs-hero">
            <span className="vs-hero__avatar" />
            <span className="vs-hero__badge">VS</span>
            <span className="vs-hero__avatar" />
          </div>

          <h2 className="section-title">Challenge a Friend</h2>
          <p className="section-desc">
            Create a lobby and invite a friend to play together.
          </p>

          <div className="btn-stack">
            <button type="button" className="btn-primary">
              <Plus size={20} />
              Create Lobby
            </button>
            <button type="button" className="btn-secondary">
              <Link2 size={18} />
              Join with Code
            </button>
          </div>
        </main>
      </div>
    </div>
  )
}