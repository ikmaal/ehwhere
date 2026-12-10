import { lazy, Suspense, type ReactNode } from 'react'
import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom'
import './App.css'
import { AuthProvider } from './contexts/AuthContext'
import { AppShell } from './components/AppShell'
import { RequireSession } from './components/RequireSession'
import { RouteFallback } from './components/RouteFallback'
import { WelcomePage } from './pages/WelcomePage'
import { loadActiveGame, type GameNavigationState } from './utils/game'

const HomePage = lazy(() =>
  import('./pages/HomePage').then((module) => ({ default: module.HomePage })),
)
const OneVsOnePage = lazy(() =>
  import('./pages/OneVsOnePage').then((module) => ({ default: module.OneVsOnePage })),
)
const CreateLobbyPage = lazy(() =>
  import('./pages/CreateLobbyPage').then((module) => ({ default: module.CreateLobbyPage })),
)
const JoinLobbyPage = lazy(() =>
  import('./pages/JoinLobbyPage').then((module) => ({ default: module.JoinLobbyPage })),
)
const LobbyPage = lazy(() =>
  import('./pages/LobbyPage').then((module) => ({ default: module.LobbyPage })),
)
const LeaderboardPage = lazy(() =>
  import('./pages/LeaderboardPage').then((module) => ({ default: module.LeaderboardPage })),
)
const ProfilePage = lazy(() =>
  import('./pages/ProfilePage').then((module) => ({ default: module.ProfilePage })),
)
const SignUpPage = lazy(() =>
  import('./pages/SignUpPage').then((module) => ({ default: module.SignUpPage })),
)
const SoloPage = lazy(() =>
  import('./pages/SoloPage').then((module) => ({ default: module.SoloPage })),
)
const GamePage = lazy(() =>
  import('./pages/GamePage').then((module) => ({ default: module.GamePage })),
)

function GamePageRoute() {
  const location = useLocation()
  const fromNav = location.state as GameNavigationState | null | undefined
  const config = fromNav?.rounds ? fromNav : loadActiveGame()
  const remountKey = `${config?.code ?? 'solo'}:${config?.locationIds?.join('|') ?? 'local'}`
  return <GamePage key={remountKey} />
}

const routerBasename =
  import.meta.env.BASE_URL === '/' ? undefined : import.meta.env.BASE_URL.replace(/\/$/, '')

function LazyRoute({ children }: { children: ReactNode }) {
  return <Suspense fallback={<RouteFallback />}>{children}</Suspense>
}

export default function App() {
  return (
    <BrowserRouter basename={routerBasename}>
      <AuthProvider>
        <Routes>
          <Route path="/" element={<WelcomePage />} />
          <Route
            path="/sign-up"
            element={
              <LazyRoute>
                <SignUpPage />
              </LazyRoute>
            }
          />
          <Route element={<RequireSession />}>
            <Route element={<AppShell />}>
              <Route
                path="/home"
                element={
                  <LazyRoute>
                    <HomePage />
                  </LazyRoute>
                }
              />
              <Route
                path="/create-lobby"
                element={
                  <LazyRoute>
                    <CreateLobbyPage />
                  </LazyRoute>
                }
              />
              <Route
                path="/join-lobby"
                element={
                  <LazyRoute>
                    <JoinLobbyPage />
                  </LazyRoute>
                }
              />
              <Route
                path="/lobby"
                element={
                  <LazyRoute>
                    <LobbyPage />
                  </LazyRoute>
                }
              />
              <Route
                path="/leaderboard"
                element={
                  <LazyRoute>
                    <LeaderboardPage />
                  </LazyRoute>
                }
              />
              <Route
                path="/profile"
                element={
                  <LazyRoute>
                    <ProfilePage />
                  </LazyRoute>
                }
              />
              <Route
                path="/solo"
                element={
                  <LazyRoute>
                    <SoloPage />
                  </LazyRoute>
                }
              />
            </Route>
          </Route>
          <Route
            path="/profile/sign-up"
            element={
              <LazyRoute>
                <SignUpPage />
              </LazyRoute>
            }
          />
          <Route
            path="/1v1"
            element={
              <LazyRoute>
                <OneVsOnePage />
              </LazyRoute>
            }
          />
          <Route
            path="/game"
            element={
              <LazyRoute>
                <GamePageRoute />
              </LazyRoute>
            }
          />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  )
}