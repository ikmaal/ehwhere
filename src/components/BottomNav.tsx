import { NavLink } from 'react-router-dom'
import { Home, Trophy, User } from 'lucide-react'

export function BottomNav() {
  return (
    <nav className="bottom-nav" aria-label="Main">
      <NavLink
        to="/home"
        end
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