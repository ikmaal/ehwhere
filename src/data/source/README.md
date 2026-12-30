# Source data

Raw or editor-friendly files used to build assets under `src/data/`.

| File | Used by |
| --- | --- |
| `singapore_geoguessr_boundary.geojson` | Optional reference; the app imports `../singapore_geoguessr_boundary.json` at runtime |

When you update boundary geometry, regenerate the JSON in `src/data/` or export from this GeoJSON as needed.