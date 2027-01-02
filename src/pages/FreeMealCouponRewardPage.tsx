import { Loader2 } from 'lucide-react'
import { Navigate, useNavigate } from 'react-router-dom'
import { FreeMealCoupon3D } from '../components/rewards/FreeMealCoupon3D'
import { SettingsSubheader } from '../components/SettingsSubheader'
import { useAuth } from '../contexts/AuthContext'
import { useSeason1WinnerUserId } from '../hooks/useSeason1WinnerUserId'
import { isGuestUser } from '../utils/auth'
import { getSeason1MealCouponRewardForUser } from '../utils/inboxRewards'

export function FreeMealCouponRewardPage() {
  const navigate = useNavigate()
  const { user, loading } = useAuth()
  const { winnerUserId, loading: winnerLoading } = useSeason1WinnerUserId()
  const reward = user ? getSeason1MealCouponRewardForUser(user, winnerUserId) : null

  if (loading || winnerLoading) {
    return (
      <main className="screen screen--profile-inbox screen--profile-inbox-loading screen--with-nav">
        <p className="profile-loading-text">
          <Loader2 size={22} className="feedback-inbox-loading__icon" aria-hidden />
          Loading…
        </p>
      </main>
    )
  }

  if (!user) {
    return <Navigate to="/" replace />
  }

  if (isGuestUser(user) || !reward) {
    return <Navigate to="/profile/inbox" replace />
  }

  return (
    <main className="screen screen--profile-inbox screen--coupon-reward screen--with-nav">
      <SettingsSubheader
        title=""
        backLabel="Back to inbox"
        onBack={() => navigate('/profile/inbox')}
      />

      <div className="coupon-reward-body">
        <FreeMealCoupon3D
          recipientName={reward.recipientName}
          couponCode={reward.couponCode}
        />
      </div>
    </main>
  )
}