const splashVideoUrl = `${import.meta.env.BASE_URL}ehwhere_animated.webm`
const splashLogoUrl = `${import.meta.env.BASE_URL}ehwhere_icon.jpg`

export function AppLoadingSplash() {
  return (
    <div className="phone">
      <main className="screen screen--app-splash" aria-busy="true" aria-label="Loading">
        <img
          className="app-splash__logo"
          src={splashLogoUrl}
          alt=""
          width={72}
          height={72}
          decoding="async"
        />
        <video
          className="app-splash__video"
          src={splashVideoUrl}
          autoPlay
          loop
          muted
          playsInline
          preload="auto"
          aria-hidden
        />
        <p className="app-splash__label">Loading…</p>
      </main>
    </div>
  )
}