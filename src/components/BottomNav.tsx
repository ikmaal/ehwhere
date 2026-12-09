import { useMemo } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { Home, Trophy, User } from 'lucide-react'
import { loadActiveLobby } from '../utils/lobby'

export function BottomNav() {
  const location = useLocation()
  const homePath = useMemo(() => {
    void location.pathname
    return loadActiveLobby() ? '/lobby' : '/home'
  }, [location.pathname])

  return (
    <nav className="bottom-nav" aria-label="Main">
      <NavLink
        to={homePath}
        end={homePath === '/home'}
        aria-label="Home"
        className={({ isActive }) =>
          `bottom-nav__item${isActive ? ' bottom-nav__item--active' : ''}`
        }
      >
        <Home strokeWidth={2} />
      </NavLink>
      <NavLink
        to="/leaderboard"
        aria-label="Leaderboard"
        className={({ isActive }) =>
          `bottom-nav__item${isActive ? ' bottom-nav__item--active' : ''}`
        }
      >
        <Trophy strokeWidth={2} />
      </NavLink>
      <NavLink
        to="/profile"
        aria-label="Profile"
        className={({ isActive }) =>
          `bottom-nav__item${isActive ? ' bottom-nav__item--active' : ''}`
        }
      >
        <User strokeWidth={2} />
      </NavLink>
    </nav>
  )
}