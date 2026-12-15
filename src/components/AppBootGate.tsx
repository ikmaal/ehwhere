import { useCallback, useState, type ReactNode } from 'react'
import { useAuth } from '../contexts/AuthContext'
import { AppLoadingSplash } from './AppLoadingSplash'

type AppBootGateProps = {
  children: ReactNode
}

export function AppBootGate({ children }: AppBootGateProps) {
  const { loading: authLoading } = useAuth()
  const [animationDone, setAnimationDone] = useState(false)

  const handleAnimationComplete = useCallback(() => {
    setAnimationDone(true)
  }, [])

  if (authLoading || !animationDone) {
    return <AppLoadingSplash onAnimationComplete={handleAnimationComplete} />
  }

  return children
}