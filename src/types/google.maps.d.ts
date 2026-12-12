/* Minimal types when @types/google.maps is not installed yet. */
export {}

declare global {
  const google: {
    maps: {
      event: {
        trigger: (instance: unknown, eventName: string) => void
        addListener: (
          instance: unknown,
          eventName: string,
          handler: () => void,
        ) => { remove: () => void }
      }
      StreetViewPanorama: new (
        container: HTMLElement,
        options: Record<string, unknown>,
      ) => {
        setPano: (pano: string) => void
        setPosition: (latLng: unknown) => void
        setPov: (pov: { heading: number; pitch: number }) => void
        setMotionTracking: (enabled: boolean) => void
        setOptions: (options: Record<string, unknown>) => void
        getStatus: () => string
      }
      StreetViewService: new () => {
        getPanorama: (
          request: Record<string, unknown>,
          callback: (
            data: { location?: { pano?: string; latLng?: unknown } } | null,
            status: string,
          ) => void,
        ) => void
      }
      StreetViewStatus: { OK: string }
      StreetViewPreference: { NEAREST: string; BEST: string }
      StreetViewSource: { OUTDOOR: string; DEFAULT: string }
    }
  }

  interface Window {
    google?: typeof google
  }
}