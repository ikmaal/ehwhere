import { BrowserRouter, Routes, Route } from 'react-router-dom'
import './App.css'
import { AuthProvider } from './contexts/AuthContext'
import { AppShell } from './components/AppShell'
import { HomePage } from './pages/HomePage'
import { OneVsOnePage } from './pages/OneVsOnePage'
import { CreateLobbyPage } from './pages/CreateLobbyPage'
import { JoinLobbyPage } from './pages/JoinLobbyPage'
import { LobbyPage } from './pages/LobbyPage'
import { LeaderboardPage } from './pages/LeaderboardPage'
import { ProfilePage } from './pages/ProfilePage'
import { SignUpPage } from './pages/SignUpPage'
import { SoloPage } from './pages/SoloPage'
import { GamePage } from './pages/GamePage'

const routerBasename =
  import.meta.env.BASE_URL === '/' ? undefined : import.meta.env.BASE_URL.replace(/\/$/, '')

export default function App() {
  return (
    <BrowserRouter basename={routerBasename}>
      <AuthProvider>
      <Routes>
        <Route element={<AppShell />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/create-lobby" element={<CreateLobbyPage />} />
          <Route path="/join-lobby" element={<JoinLobbyPage />} />
          <Route path="/lobby" element={<LobbyPage />} />
          <Route path="/leaderboard" element={<LeaderboardPage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/profile/sign-up" element={<SignUpPage />} />
        </Route>
        <Route path="/1v1" element={<OneVsOnePage />} />
        <Route path="/solo" element={<SoloPage />} />
        <Route path="/game" element={<GamePage />} />
      </Routes>
      </AuthProvider>
    </BrowserRouter>
  )
}