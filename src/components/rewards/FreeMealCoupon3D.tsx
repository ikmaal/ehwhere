import { useCallback, useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import { CouponBarcode } from './CouponBarcode'

const brandLogoUrl = `${import.meta.env.BASE_URL}ehwhere_icon.jpg`

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

type FreeMealCoupon3DProps = {
  recipientName: string
  couponCode: string
}

export function FreeMealCoupon3D({ recipientName, couponCode }: FreeMealCoupon3DProps) {
  const dragging = useRef(false)
  const pointerId = useRef<number | null>(null)
  const lastPoint = useRef({ x: 0, y: 0 })
  const [tilt, setTilt] = useState({ rx: 5, ry: -8 })

  const applyDelta = useCallback((deltaX: number, deltaY: number) => {
    setTilt((prev) => ({
      rx: clamp(prev.rx - deltaY * 0.26, -20, 20),
      ry: clamp(prev.ry + deltaX * 0.26, -24, 24),
    }))
  }, [])

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    dragging.current = true
    pointerId.current = event.pointerId
    lastPoint.current = { x: event.clientX, y: event.clientY }
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!dragging.current || pointerId.current !== event.pointerId) return
    const deltaX = event.clientX - lastPoint.current.x
    const deltaY = event.clientY - lastPoint.current.y
    lastPoint.current = { x: event.clientX, y: event.clientY }
    applyDelta(deltaX, deltaY)
  }

  const endDrag = (event: PointerEvent<HTMLDivElement>) => {
    if (pointerId.current !== event.pointerId) return
    dragging.current = false
    pointerId.current = null
    try {
      event.currentTarget.releasePointerCapture(event.pointerId)
    } catch {
      /* already released */
    }
  }

  const foilX = 42 + tilt.ry * 2.2
  const foilY = 38 - tilt.rx * 1.8
  const holoAngle = 118 + tilt.ry * 3 + tilt.rx * 2

  const holoRainbowStyle: CSSProperties = {
    background: `linear-gradient(
      ${holoAngle}deg,
      rgba(100, 210, 255, 0) 0%,
      rgba(100, 210, 255, 0.45) 14%,
      rgba(170, 130, 255, 0.5) 30%,
      rgba(255, 210, 120, 0.52) 46%,
      rgba(130, 255, 200, 0.48) 62%,
      rgba(255, 150, 210, 0.5) 78%,
      rgba(110, 170, 255, 0.42) 90%,
      rgba(100, 210, 255, 0) 100%
    )`,
    backgroundSize: '240% 240%',
    backgroundPosition: `${foilX}% ${foilY}%`,
  }

  const holoSheenStyle: CSSProperties = {
    background: `radial-gradient(
      circle at ${foilX}% ${foilY}%,
      rgba(255, 255, 255, 0.85) 0%,
      rgba(255, 255, 255, 0.28) 16%,
      transparent 50%
    )`,
  }

  const holoSparkleStyle: CSSProperties = {
    backgroundPosition: `${foilX * 1.6}% ${foilY * 1.6}%`,
    transform: `rotate(${-8 + tilt.ry * 1.2}deg) scale(1.08)`,
  }

  const cardStyle: CSSProperties = {
    transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
  }

  return (
    <div className="meal-coupon-scene">
      <div
        className="meal-coupon meal-coupon--ticket"
        role="img"
        aria-label="Free meal coupon ticket, twenty dollar maximum budget"
        style={cardStyle}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
      >
        <div className="meal-coupon__inner meal-coupon__inner--ticket">
          <span className="meal-coupon__notch meal-coupon__notch--left" aria-hidden />
          <span className="meal-coupon__notch meal-coupon__notch--right" aria-hidden />

          <div className="meal-coupon__main">
            <div className="meal-coupon__main-top">
              <img
                className="meal-coupon__logo"
                src={brandLogoUrl}
                alt=""
                width={28}
                height={28}
                decoding="async"
              />
              <span className="meal-coupon__badge">Season 1</span>
            </div>
            <h3 className="meal-coupon__title">Free Meal</h3>
            <p className="meal-coupon__subtitle">Winner reward · One meal on us</p>
            <p className="meal-coupon__budget">
              <span className="meal-coupon__budget-amount">$20 max</span> meal budget
            </p>
            <div className="meal-coupon__recipient">
              <span className="meal-coupon__recipient-label">Issued to</span>
              <span className="meal-coupon__recipient-name">{recipientName}</span>
            </div>
          </div>

          <div className="meal-coupon__divider" aria-hidden>
            <span className="meal-coupon__divider-hole meal-coupon__divider-hole--top" />
            <span className="meal-coupon__divider-hole meal-coupon__divider-hole--bottom" />
          </div>

          <div className="meal-coupon__stub">
            <div className="meal-coupon__barcode-wrap">
              <CouponBarcode value={couponCode} className="meal-coupon__barcode" />
            </div>
            <div className="meal-coupon__code-wrap">
              <p className="meal-coupon__code">{couponCode}</p>
            </div>
          </div>
        </div>

        <div className="meal-coupon__holo meal-coupon__holo--rainbow" aria-hidden style={holoRainbowStyle} />
        <div className="meal-coupon__holo meal-coupon__holo--sparkle" aria-hidden style={holoSparkleStyle} />
        <div className="meal-coupon__holo meal-coupon__holo--sheen" aria-hidden style={holoSheenStyle} />
      </div>
    </div>
  )
}