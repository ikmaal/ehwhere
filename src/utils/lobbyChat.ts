import type { RealtimeChannel } from '@supabase/supabase-js'
import { getSupabase, isSupabaseConfigured } from '../lib/supabase'
import { normalizeLobbyCode } from './lobby'

export type LobbyChatMessage = {
  id: string
  userId: string
  text: string
}

const CHAT_EVENT = 'lobby_chat'

export function createLobbyChatConnection(
  code: string,
  onMessage: (message: LobbyChatMessage) => void,
): { send: (message: LobbyChatMessage) => void; close: () => void } {
  if (!isSupabaseConfigured) {
    return {
      send: () => undefined,
      close: () => undefined,
    }
  }

  const supabase = getSupabase()
  const normalized = normalizeLobbyCode(code)
  let channel: RealtimeChannel | null = null

  channel = supabase
    .channel(`lobby-chat:${normalized}`)
    .on('broadcast', { event: CHAT_EVENT }, ({ payload }) => {
      const message = payload as LobbyChatMessage | undefined
      if (!message?.userId || typeof message.text !== 'string') return
      onMessage({
        id: message.id ?? `${message.userId}-${Date.now()}`,
        userId: message.userId,
        text: message.text.trim().slice(0, 80),
      })
    })
    .subscribe()

  return {
    send(message: LobbyChatMessage) {
      void channel?.send({
        type: 'broadcast',
        event: CHAT_EVENT,
        payload: message,
      })
    },
    close() {
      if (channel) void supabase.removeChannel(channel)
      channel = null
    },
  }
}