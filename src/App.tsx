import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom'
import './App.css'
import { AppBootGate } from './components/AppBootGate'
import { AuthProvider } from './contexts/AuthContext'
import { PublicProfileProvider } from './contexts/PublicProfileContext'
import { AppShell } from './components/AppShell'
import { RequireSession } from './components/RequireSession'
import { WelcomePage } from './pages/WelcomePage'
import { HomePage } from './pages/HomePage'
import { RankedMatchPage } from './pages/RankedMatchPage'
import { VsQueuePage } from './pages/VsQueuePage'
import { CreateLobbyPage } from './pages/CreateLobbyPage'
import { JoinLobbyPage } from './pages/JoinLobbyPage'
import { LobbyPage } from './pages/LobbyPage'
import { LeaderboardPage } from './pages/LeaderboardPage'
import { ProfilePage } from './pages/ProfilePage'
import { ProfileSettingsPage } from './pages/ProfileSettingsPage'
import { FeedbackPage } from './pages/FeedbackPage'
import { FeedbackInboxPage } from './pages/FeedbackInboxPage'
import { InboxPage } from './pages/InboxPage'
import { InboxMessageDetailPage } from './pages/InboxMessageDetailPage'
import { FreeMealCouponRewardPage } from './pages/FreeMealCouponRewardPage'
import { SignUpPage } from './pages/SignUpPage'
import { SoloPage } from './pages/SoloPage'
import { DailyChallengePage } from './pages/DailyChallengePage'
import { GamePage } from './pages/GamePage'
import { loadActiveGame, type GameNavigationState } from './utils/game'

function GamePageRoute() {
  const location = useLocation()
  const fromNav = location.state as GameNavigationState | null | undefined
  const config = fromNav?.rounds ? fromNav : loadActiveGame()
  const remountKey = `${config?.code ?? 'solo'}:${config?.locationIds?.join('|') ?? 'local'}`
  return <GamePage key={remountKey} />
}

const routerBasename =
  import.meta.env.BASE_URL === '/' ? undefined : import.meta.env.BASE_URL.replace(/\/$/, '')

export default function App() {
  return (
    <BrowserRouter basename={routerBasename}>
      <AuthProvider>
        <AppBootGate>
        <PublicProfileProvider>
        <Routes>
          <Route path="/" element={<WelcomePage />} />
          <Route path="/sign-up" element={<SignUpPage />} />
          <Route element={<RequireSession />}>
            <Route element={<AppShell />}>
              <Route path="/home" element={<HomePage />} />
              <Route path="/create-lobby" element={<CreateLobbyPage />} />
              <Route path="/join-lobby" element={<JoinLobbyPage />} />
              <Route path="/lobby" element={<LobbyPage />} />
              <Route path="/leaderboard" element={<LeaderboardPage />} />
              <Route path="/profile" element={<ProfilePage />} />
              <Route path="/profile/settings" element={<ProfileSettingsPage />} />
              <Route path="/profile/inbox" element={<InboxPage />} />
              <Route path="/profile/inbox/messages/:messageId" element={<InboxMessageDetailPage />} />
              <Route
                path="/profile/inbox/rewards/season1-meal"
                element={<FreeMealCouponRewardPage />}
              />
              <Route path="/profile/feedback" element={<FeedbackPage />} />
              <Route path="/profile/feedback/inbox" element={<FeedbackInboxPage />} />
              <Route path="/solo" element={<SoloPage />} />
              <Route path="/daily" element={<DailyChallengePage />} />
              <Route path="/vs" element={<RankedMatchPage />} />
              <Route path="/vs/queue" element={<VsQueuePage />} />
            </Route>
          </Route>
          <Route path="/profile/sign-up" element={<SignUpPage />} />
          <Route path="/1v1" element={<RankedMatchPage />} />
          <Route path="/game" element={<GamePageRoute />} />
        </Routes>
        </PublicProfileProvider>
        </AppBootGate>
      </AuthProvider>
    </BrowserRouter>
  )
}