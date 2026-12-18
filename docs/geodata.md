# Real map reference vs. the authored world

The village is an original game environment, not a surveyed reconstruction. Its 14,000 × 10,000 metre **local** world rectangle is 140 km². It is centered on Kadamtala, Pirojpur, at 22.620649497590605° N, 89.95863529653963° E. Independently sourced features can be placed in exactly the same coordinate space; they do not make the synthetic terrain, buildings or outer region factual.

## A real, reproducible central sample

The earlier [public Kadamtala project](https://github.com/IAFahim/village.bd.pirojpur/tree/ad708a8055dacc110039392d3dc8794b2a85b59d) published a [filtered OSM extract](https://github.com/IAFahim/village.bd.pirojpur/blob/ad708a8055dacc110039392d3dc8794b2a85b59d/map.js) with [the source, date, original XML hash, projection and scope documented](https://github.com/IAFahim/village.bd.pirojpur/blob/ad708a8055dacc110039392d3dc8794b2a85b59d/README.md#sources-and-limits). This data covers a small central patch, not the whole 140 km². It contains no reference photograph or private image.

From the repository root, with Node 22+:

```sh
curl -fL 'https://raw.githubusercontent.com/IAFahim/village.bd.pirojpur/ad708a8055dacc110039392d3dc8794b2a85b59d/map.js' -o kadamtala-map.js
node tools/prepare-geodata.mjs --format kadamtala-archive --input kadamtala-map.js --output centre-osm.json
```

The importer checks the exact archived SHA-256, parses only its JSON literal (never executes JavaScript), inverts the original packer's documented metre conversion and transforms it to this world's axes. These are rounded source positions, not the original precision. The source XML hash/date in the output are the publisher's records, not a second fetch of the XML. The archived `map.js` Git blob was independently verified as `e532568c745479a6dada81c11961d74a3590abed`.

| Checked on the pinned extract | Result |
|---|---|
| Central features | 6 distinct road ways (7 pieces), 4 canals, 8 water areas, 270 building footprints |
| Unresolved features | 0 diagnostics |
| Local bounds of retained vertices | X 6,364.084–7,715.817 m; Z 4,350.207–5,578.243 m (envelope, not a survey of the enclosed rectangle) |
| Footprints with explicit height or level count | 0 of 270; these polygons do not supply architectural models or elevations |
| Source SHA-256 | `7e331c1305dce44a72b395735358bd4a3783a9f66e2106c92b616429266b26e8` |
| Output SHA-256 | `7c572f125d1e3a0f93faba3927f0c36702468ec90e21cb219de3a41a3c387a9f` |

## Import a newer, wider extract

```sh
node tools/prepare-geodata.mjs --query > kadamtala.overpassql
# Optional: --query --with-buildings adds building footprints (a larger request).
# Run the query in a permitted Overpass service, save the raw JSON, then work offline:
node tools/prepare-geodata.mjs --input response.json --output kadamtala-osm.json
node --test tests/geodata.test.mjs
```

The [Overpass QL](https://wiki.openstreetmap.org/wiki/Overpass_API/Overpass_QL) query covers south 22.5754981°, west 89.8905464°, north 22.6658009°, east 90.0267242° (rounded outward). It requests **full** feature geometry for clipping on the client: do not add output bounding-box cropping to `out geom`. Element selection depends on what is mapped and what the source spatial query returns; exceptionally large features crossing or enclosing the box without a selected node/member can be absent. For complete regional extraction use a permitted offline regional database with an intersection-aware extract. Do not retry overloaded public services in a loop. Keep the original response with `inputSha256` and its OSM snapshot timestamp when available. An Overpass timeout/error `remark` causes the importer to stop, not publish a truncated layer. The tool does not query a network at runtime.

## Output contract

- `schema: vil.geodata/1`. Positions are **metres, not GeoJSON**; tuples are `[x,z]`. Local (7000,5000) is the center; X increases east, Z south, Y is up and is **not supplied**. Projection: longitude/latitude differences scaled by WGS84 east and north radii of curvature at the center. Extent is exact in this engineering grid, not a claim of exact geodesic area. Source features are rounded to the nearest millimetre in output; that does not imply survey precision.
- Every feature retains its `sourceId` (for example, `way/330787511`), source link for OSM imports, selected original tags and version if present. Supported water/building multipolygons retain all boundary `sourceWayIds`. Addresses and personal contributor metadata are not imported. Anonymous polygons are not guessed to be any particular building type.
- `road` and `water-line` have `lines`, an array of polylines. Each line is physically clipped to the domain, split on outside excursions. Preserve breaks. A centerline carries no implicit width, elevation, traffic direction, flood level or traversability. Honor bridge/layer/tunnel/access tags when present.
- `water-area` and `building-footprint` have indexed planar `vertices` and `triangles`. The latter point upward for coordinates `[x,0,z]`. The importer assembles multipolygon member endpoints, assigns holes to the containing outer ring, triangulates concavity/holes, clips each triangle to the world box and verifies source triangulation area. It does not make islands into water or span disconnected features along a tile edge. Invalid/unsupported rings and missing members appear in `diagnostics`; check them before use. Non-boundary relation members are ignored. Invalid input is not repaired as a factual footprint. This is not a full OSM topology validator.
- Records and tag keys are ordered for deterministic output; identical source bytes yield identical output. `inputSha256` intentionally changes if the raw file changes. Synthetic tests are tagged `synthetic-fixture`, without OSM attribution/links. Do not label fixtures or procedural features OSM. Keep references distinct from authored visual assets.

## Open-data credit

The OSM-derived geometry is © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), under the [Open Database License (ODbL 1.0)](https://opendatacommons.org/licenses/odbl/1-0/). Keep source and license information with redistributed map data, including adapted databases, and include the credit where users encounter OSM-derived maps or layers. See the [OSMF attribution guidelines](https://osmfoundation.org/wiki/Licence/Attribution_Guidelines). This credit is for the map data, not an assertion that original models, game code, synthetic geography or media come from OpenStreetMap.
