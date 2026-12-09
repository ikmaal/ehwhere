import {
  SINGAPORE_PLAY_BOUNDS,
  SINGAPORE_PLAY_CENTER,
} from '../utils/singaporeBoundary'

export type SingaporeLocation = {
  id: string
  lat: number
  lng: number
  heading: number
  label: string
}

/** Curated public-road coordinates across Singapore (Street View coverage). */
export const SINGAPORE_LOCATIONS: SingaporeLocation[] = [
  { id: 'mbs', lat: 1.283757, lng: 103.859054, heading: 110, label: 'Marina Bay Sands' },
  { id: 'gbtb', lat: 1.281568, lng: 103.863613, heading: 200, label: 'Gardens by the Bay' },
  { id: 'raffles', lat: 1.294725, lng: 103.854501, heading: 45, label: 'Raffles Place' },
  { id: 'chinatown', lat: 1.283425, lng: 103.844334, heading: 350, label: 'Chinatown' },
  { id: 'little-india', lat: 1.306399, lng: 103.849998, heading: 90, label: 'Little India' },
  { id: 'bugis', lat: 1.300996, lng: 103.856384, heading: 160, label: 'Bugis' },
  { id: 'orchard', lat: 1.303948, lng: 103.831933, heading: 270, label: 'Orchard Road' },
  { id: 'somerset', lat: 1.300423, lng: 103.839134, heading: 0, label: 'Somerset' },
  { id: 'dhoby', lat: 1.298702, lng: 103.846115, heading: 120, label: 'Dhoby Ghaut' },
  { id: 'clarke', lat: 1.287953, lng: 103.846413, heading: 80, label: 'Clarke Quay' },
  { id: 'boat', lat: 1.286793, lng: 103.849358, heading: 300, label: 'Boat Quay' },
  { id: 'esplanade', lat: 1.289408, lng: 103.855279, heading: 20, label: 'Esplanade' },
  { id: 'merlion', lat: 1.286808, lng: 103.854534, heading: 340, label: 'Merlion Park' },
  { id: 'kampong-glam', lat: 1.302175, lng: 103.859917, heading: 210, label: 'Kampong Glam' },
  { id: 'haji', lat: 1.302558, lng: 103.859101, heading: 180, label: 'Haji Lane' },
  { id: 'tiong', lat: 1.317339, lng: 103.856552, heading: 95, label: 'Tiong Bahru' },
  { id: 'katong', lat: 1.305359, lng: 103.903219, heading: 15, label: 'Katong' },
  { id: 'joo-chiat', lat: 1.314414, lng: 103.901413, heading: 70, label: 'Joo Chiat' },
  { id: 'bedok', lat: 1.324068, lng: 103.930309, heading: 140, label: 'Bedok' },
  { id: 'tampines', lat: 1.353875, lng: 103.944822, heading: 50, label: 'Tampines' },
  { id: 'pasir-ris', lat: 1.372411, lng: 103.949363, heading: 200, label: 'Pasir Ris' },
  { id: 'woodlands', lat: 1.436047, lng: 103.786034, heading: 10, label: 'Woodlands' },
  { id: 'yishun', lat: 1.430193, lng: 103.835456, heading: 120, label: 'Yishun' },
  { id: 'ang-mo', lat: 1.369465, lng: 103.849472, heading: 260, label: 'Ang Mo Kio' },
  { id: 'bishan', lat: 1.350705, lng: 103.848987, heading: 90, label: 'Bishan' },
  { id: 'toa-payoh', lat: 1.334283, lng: 103.847654, heading: 180, label: 'Toa Payoh' },
  { id: 'novena', lat: 1.320436, lng: 103.843914, heading: 0, label: 'Novena' },
  { id: 'jurong-east', lat: 1.332430, lng: 103.743690, heading: 45, label: 'Jurong East' },
  { id: 'jurong-west', lat: 1.340288, lng: 103.705913, heading: 130, label: 'Jurong West' },
  { id: 'clementi', lat: 1.315198, lng: 103.764911, heading: 300, label: 'Clementi' },
  { id: 'buona-vista', lat: 1.307205, lng: 103.790497, heading: 60, label: 'Buona Vista' },
  { id: 'holland', lat: 1.312102, lng: 103.795867, heading: 210, label: 'Holland Village' },
  { id: 'sentosa', lat: 1.254047, lng: 103.823808, heading: 75, label: 'Sentosa' },
  { id: 'harbourfront', lat: 1.265378, lng: 103.821541, heading: 155, label: 'HarbourFront' },
  { id: 'labrador', lat: 1.266535, lng: 103.802909, heading: 20, label: 'Labrador Park' },
  { id: 'queenstown', lat: 1.294628, lng: 103.805915, heading: 95, label: 'Queenstown' },
  { id: 'macritchie', lat: 1.346761, lng: 103.830391, heading: 40, label: 'MacRitchie' },
  { id: 'seletar', lat: 1.404349, lng: 103.874023, heading: 170, label: 'Seletar' },
  { id: 'punggol', lat: 1.405135, lng: 103.902695, heading: 280, label: 'Punggol' },
  { id: 'sengkang', lat: 1.391621, lng: 103.895004, heading: 110, label: 'Sengkang' },
  { id: 'hougang', lat: 1.372381, lng: 103.892438, heading: 200, label: 'Hougang' },
  { id: 'serangoon', lat: 1.349592, lng: 103.873527, heading: 15, label: 'Serangoon' },
  { id: 'kallang', lat: 1.311383, lng: 103.871258, heading: 85, label: 'Kallang' },
  { id: 'geylang', lat: 1.314339, lng: 103.879951, heading: 250, label: 'Geylang' },
  { id: 'changi-village', lat: 1.389130, lng: 103.987984, heading: 130, label: 'Changi Village' },
  { id: 'tanah-merah', lat: 1.327262, lng: 103.946289, heading: 310, label: 'Tanah Merah' },
  { id: 'ubi', lat: 1.327890, lng: 103.898544, heading: 0, label: 'Ubi' },
  { id: 'lavender', lat: 1.307338, lng: 103.862755, heading: 180, label: 'Lavender' },
  { id: 'bencoolen', lat: 1.298478, lng: 103.850320, heading: 270, label: 'Bencoolen' },
  { id: 'farrer', lat: 1.312477, lng: 103.854401, heading: 60, label: 'Farrer Park' },
]

export const SINGAPORE_MAP_CENTER = SINGAPORE_PLAY_CENTER

/** Leaflet bounds for the guess map (GeoGuessr play polygon). */
export const SINGAPORE_MAP_BOUNDS = SINGAPORE_PLAY_BOUNDS