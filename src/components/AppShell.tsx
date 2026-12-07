import { Outlet } from 'react-router-dom'
import { BottomNav } from './BottomNav'
export function AppShell() {
  return (
    <div className="phone">
      <div className="phone__scroll">
        <Outlet />
      </div>
      <BottomNav />
    </div>
  )
}