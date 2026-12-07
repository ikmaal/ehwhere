import { BrowserRouter, Routes, Route } from 'react-router-dom'
import './App.css'
import { AppShell } from './components/AppShell'
import { HomePage } from './pages/HomePage'
import { OneVsOnePage } from './pages/OneVsOnePage'
import { LeaderboardPage } from './pages/LeaderboardPage'
import { ProfilePage } from './pages/ProfilePage'
import { SoloPage } from './pages/SoloPage'

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AppShell />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/leaderboard" element={<LeaderboardPage />} />
          <Route path="/profile" element={<ProfilePage />} />
        </Route>
        <Route path="/1v1" element={<OneVsOnePage />} />
        <Route path="/solo" element={<SoloPage />} />
      </Routes>
    </BrowserRouter>
  )
}