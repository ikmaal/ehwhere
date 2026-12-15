import { useEffect, useRef } from 'react'

const assetBase = import.meta.env.BASE_URL
/** MP4 with a solid white background — preferred on iOS / mobile (no WebM alpha black matte). */
const splashVideoMp4Url = `${assetBase}ehwhere_animated.mp4`
const splashVideoWebmUrl = `${assetBase}ehwhere_animated.webm`

/** Skip the intro and play from this timestamp (seconds). */
const SPLASH_START_SECONDS = 3

/** Fallback if the video cannot load or play (e.g. autoplay blocked). */
const SPLASH_FALLBACK_MS = 8_000

type AppLoadingSplashProps = {
  onAnimationComplete: () => void
}

export function AppLoadingSplash({ onAnimationComplete }: AppLoadingSplashProps) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const completedRef = useRef(false)

  useEffect(() => {
    const video = videoRef.current
    if (!video) return

    const completeOnce = () => {
      if (completedRef.current) return
      completedRef.current = true
      onAnimationComplete()
    }

    const fallbackTimer = window.setTimeout(completeOnce, SPLASH_FALLBACK_MS)

    const onEnded = () => completeOnce()
    const onError = () => completeOnce()

    const startPlayback = () => {
      const duration = video.duration
      const startAt =
        Number.isFinite(duration) && duration > 0
          ? Math.min(SPLASH_START_SECONDS, Math.max(0, duration - 0.05))
          : SPLASH_START_SECONDS

      const playFromSeek = () => {
        void video.play().catch(() => {
          /* Autoplay blocked — fallback timer still runs. */
        })
      }

      if (Math.abs(video.currentTime - startAt) < 0.05) {
        playFromSeek()
        return
      }

      video.addEventListener('seeked', playFromSeek, { once: true })
      video.currentTime = startAt
    }

    video.addEventListener('ended', onEnded)
    video.addEventListener('error', onError)
    if (video.readyState >= HTMLMediaElement.HAVE_METADATA) {
      startPlayback()
    } else {
      video.addEventListener('loadedmetadata', startPlayback, { once: true })
    }

    return () => {
      window.clearTimeout(fallbackTimer)
      video.removeEventListener('ended', onEnded)
      video.removeEventListener('error', onError)
    }
  }, [onAnimationComplete])

  return (
    <div className="phone">
      <main className="screen screen--app-splash" aria-busy="true" aria-label="Loading app">
        <div className="app-splash__video-frame">
          <video
            ref={videoRef}
            className="app-splash__video"
            autoPlay
            muted
            playsInline
            preload="auto"
            aria-hidden
          >
            <source src={splashVideoMp4Url} type="video/mp4" />
            <source src={splashVideoWebmUrl} type="video/webm" />
          </video>
        </div>
      </main>
    </div>
  )
}