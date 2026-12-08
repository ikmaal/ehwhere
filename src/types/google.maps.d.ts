/* Minimal types when @types/google.maps is not installed yet. */
export {}

declare global {
  const google: {
    maps: {
      StreetViewPanorama: new (
        container: HTMLElement,
        options: Record<string, unknown>,
      ) => {
        setPano: (pano: string) => void
        setPosition: (latLng: unknown) => void
        setPov: (pov: { heading: number; pitch: number }) => void
      }
      StreetViewService: new () => {
        getPanorama: (
          request: { location: { lat: number; lng: number }; radius: number },
          callback: (
            data: { location?: { pano?: string; latLng?: unknown } } | null,
            status: string,
          ) => void,
        ) => void
      }
      StreetViewStatus: { OK: string }
    }
  }

  interface Window {
    google?: typeof google
  }
}