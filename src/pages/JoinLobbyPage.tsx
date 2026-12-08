import { useEffect } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { formatLobbyCodeInput } from '../utils/lobby'

/** Redirects to home and opens the join lobby modal. */
export function JoinLobbyPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()

  useEffect(() => {
    const rawCode = searchParams.get('code') ?? ''
    const joinCode = rawCode ? formatLobbyCodeInput(rawCode) : undefined
    navigate('/', { replace: true, state: { joinLobby: true, joinCode } })
  }, [navigate, searchParams])

  return null
}