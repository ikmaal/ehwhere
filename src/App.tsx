import { BrowserRouter, Routes, Route } from 'react-router-dom'
import './App.css'
import { AppShell } from './components/AppShell'
import { HomePage } from './pages/HomePage'
import { OneVsOnePage } from './pages/OneVsOnePage'
import { CreateLobbyPage } from './pages/CreateLobbyPage'
import { LobbyPage } from './pages/LobbyPage'
import { LeaderboardPage } from './pages/LeaderboardPage'
import { ProfilePage } from './pages/ProfilePage'
import { SoloPage } from './pages/SoloPage'

const routerBasename =
  import.meta.env.BASE_URL === '/' ? undefined : import.meta.env.BASE_URL.replace(/\/$/, '')

export default function App() {
  return (
    <BrowserRouter basename={routerBasename}>
      <Routes>
        <Route element={<AppShell />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/create-lobby" element={<CreateLobbyPage />} />
          <Route path="/lobby" element={<LobbyPage />} />
          <Route path="/leaderboard" element={<LeaderboardPage />} />
          <Route path="/profile" element={<ProfilePage />} />
        </Route>
        <Route path="/1v1" element={<OneVsOnePage />} />
        <Route path="/solo" element={<SoloPage />} />
      </Routes>
    </BrowserRouter>
  )
}