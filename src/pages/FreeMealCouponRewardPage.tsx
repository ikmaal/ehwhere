import { Navigate, useNavigate } from 'react-router-dom'
import { FreeMealCoupon3D } from '../components/rewards/FreeMealCoupon3D'
import { SettingsSubheader } from '../components/SettingsSubheader'
import { useAuth } from '../contexts/AuthContext'
import { isGuestUser } from '../utils/auth'
import { getSeason1MealCouponRewardForUser } from '../utils/inboxRewards'

export function FreeMealCouponRewardPage() {
  const navigate = useNavigate()
  const { user, loading } = useAuth()
  const reward = user ? getSeason1MealCouponRewardForUser(user) : null

  if (loading) {
    return (
      <main className="screen screen--profile-inbox screen--profile-inbox-loading screen--with-nav">
        <p className="profile-loading-text">Loading…</p>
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