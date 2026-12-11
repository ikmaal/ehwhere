export type SavedMapView = {
  lat: number
  lng: number
  zoom: number
}

const savedByKey = new Map<string, SavedMapView>()

export function getSavedGuessMapView(key: string): SavedMapView | undefined {
  return savedByKey.get(key)
}

export function setSavedGuessMapView(key: string, view: SavedMapView) {
  savedByKey.set(key, view)
}