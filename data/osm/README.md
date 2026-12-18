# Kadamtala center: mapped geometry

**Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/).** This directory is a separate map database, not the license or provenance of the game's original assets. If displayed or redistributed, retain attribution and follow the ODbL and [OSMF attribution guidelines](https://osmfoundation.org/wiki/Licence/Attribution_Guidelines).

- [kadamtala-centre.json](kadamtala-centre.json) contains the map layer in the village's local metres: 6 road ways (7 pieces), 4 canals, 8 water areas and 270 building footprints. No source building heights are known. It is not a three-dimensional building survey.
- [source-map.js.txt](source-map.js.txt) preserves the exact map data from [IAFahim/village.bd.pirojpur @ ad708a8055](https://github.com/IAFahim/village.bd.pirojpur/blob/ad708a8055dacc110039392d3dc8794b2a85b59d/map.js); Git blob `e532568c745479a6dada81c11961d74a3590abed`. The original project lists its [OSM extract and provenance](https://github.com/IAFahim/village.bd.pirojpur/blob/ad708a8055dacc110039392d3dc8794b2a85b59d/README.md#sources-and-limits), fetched 2026-12-15. The text file is parsed as data, not executed.
- The retained geometry spans X 6,364.084–7,715.817 and Z 4,350.207–5,578.243 relative to the north-west corner of the world. These are the extents of returned vertices, not a claim that everything in the enclosing 1.35 × 1.23 km rectangle was mapped. The extract does **not** cover the entire 14 × 10 km authored world.
- From the repository root, regenerate offline and compare bytes:

```sh
node tools/prepare-geodata.mjs --format kadamtala-archive --input data/osm/source-map.js.txt --output /tmp/vil-centre-osm.json
cmp /tmp/vil-centre-osm.json data/osm/kadamtala-centre.json
node --test tests/geodata.test.mjs
```

Full projection, schema, source/output hashes, and wider-area intake: [map data guide](../../docs/geodata.md). Neither file contains the owner's reference photograph.
