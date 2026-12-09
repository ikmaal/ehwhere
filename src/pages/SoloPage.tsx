import { useNavigate } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
export function SoloPage() {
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
            <span className="top-bar__title">Solo Play</span>
          </header>

          <h2 className="section-title" style={{ marginTop: 48 }}>
            Coming soon
          </h2>
          <p className="section-desc">
            Street View rounds across Singapore will land here next.
          </p>
        </main>
      </div>
    </div>
  )
}