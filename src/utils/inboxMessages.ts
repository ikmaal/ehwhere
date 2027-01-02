import type { User } from '@supabase/supabase-js'
import {
  isSeason1WinnerUser,
  SEASON_1_WINNER_DISPLAY_NAME,
} from '../config/season1Winner'

const badgeBase = import.meta.env.BASE_URL

export type InboxMessagePrize = {
  id: string
  title: string
  subtitle: string
  imageUrl?: string
  actionLabel?: string
  routePath?: string
}

export type InboxMessage = {
  id: string
  eyebrow: string
  listTitle: string
  listPreview: string
  title: string
  body: string[]
  prizesHeading: string
  prizes: InboxMessagePrize[]
  signOff: string
}

function buildSeason1WinnerMessage(): InboxMessage {
  const name = SEASON_1_WINNER_DISPLAY_NAME
  return {
    id: 'season1-winner',
    eyebrow: 'Season 1',
    listTitle: 'You won Season 1!',
    listPreview: `${name}, you topped the solo leaderboard — tap to read your congratulations and prizes.`,
    title: `Congratulations, ${name} — you're our Season 1 champion!`,
    body: [
      `Hey ${name}, what a run! You finished at the top of the Season 1 solo leaderboard, and we couldn't be happier for you.`,
      'Thanks for exploring Singapore with us round after round. This win is well deserved — enjoy the perks below, and open Rewards for your free meal coupon.',
    ],
    prizesHeading: 'Your prizes',
    prizes: [
      {
        id: 'season1-badge',
        title: 'Season 1 Winner badge',
        subtitle: 'Shown on your profile achievements',
        imageUrl: `${badgeBase}ehwhere_season1.png`,
      },
      {
        id: 'season1-meal',
        title: 'Free Meal Coupon',
        subtitle: 'Up to $20 · Open from Rewards',
        actionLabel: 'View coupon',
        routePath: '/profile/inbox/rewards/season1-meal',
      },
    ],
    signOff: '— The Ehwhere team',
  }
}

export function getInboxMessagesForUser(
  user: User,
  winnerUserId: string | null,
): InboxMessage[] {
  if (!isSeason1WinnerUser(user.id, winnerUserId)) return []
  return [buildSeason1WinnerMessage()]
}

export function getInboxMessageForUser(
  user: User,
  messageId: string,
  winnerUserId: string | null,
): InboxMessage | null {
  return (
    getInboxMessagesForUser(user, winnerUserId).find((message) => message.id === messageId) ??
    null
  )
}