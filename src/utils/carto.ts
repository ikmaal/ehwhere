/** CARTO Positron (light) raster tiles — key required since 2025. */
const CARTO_LIGHT_RASTER =
  'https://{s}.basemaps.cartocdn.com/rastertiles/light_all/{z}/{x}/{y}{r}.png'

function readCartoKey(): string | undefined {
  const names = [
    import.meta.env.VITE_CARTO_API_KEY,
    import.meta.env.VITE_CARTO_MAPS_API_KEY,
  ]
  for (const value of names) {
    const trimmed = value?.trim()
    if (trimmed) return trimmed
  }
  return undefined
}

export function isCartoConfigured(): boolean {
  return Boolean(readCartoKey())
}

export function getCartoLightTileUrl(): string {
  const key = readCartoKey()
  if (!key) return CARTO_LIGHT_RASTER
  return `${CARTO_LIGHT_RASTER}?key=${encodeURIComponent(key)}`
}

export const CARTO_TILE_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions/">CARTO</a>'