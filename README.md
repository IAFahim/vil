# VIL · River Country

An explorable 3D environment inspired by Kadamtala, Pirojpur, Bangladesh. The world measures **14 × 10 km (140 km²)**, split into 2,240 250 m tiles. The region is procedural; it is not a survey or a claim that all 140 km² are individually hand modeled. The starting neighborhood has original, editable assets for a tea stall, homestead, and pond landing.

## Walk the village

Run `python3 -m http.server 8000` in this folder and open `http://localhost:8000` in a WebGL2 browser. No build step or CDN connection is needed. Click **Enter walk**. Use WASD/arrows to move, drag or capture the pointer to look, and Shift to move faster. **M** opens the travel atlas, **F** switches to the overhead view, **H** returns to the starting area, and **L** changes the lighting. Touch controls appear on touch devices.

## Take it into your game

- [Environment export and import instructions](docs/export.md): self-contained glTF 2.0 chunks and placement data, with selectable bounds. Start with a single district before exporting the region.
- [Authored GLB buildings and environment props](assets/models): reusable assets in metre units.
- [Canal haat](assets/canal-market/README.md): a walk-in market with eight stalls and its own editable source. This standalone asset is not yet placed in the playable world.
- [Riverside school](assets/districts/riverside-school/README.md): a reusable three-classroom campus with an open assembly pavilion. Not yet placed in the playable world.
- [Editable Blender source](assets/source/delta-heritage-kit.blend): original meshes and materials.
- [Terrain and procedural world model](docs/world-model.md): metric coordinates, waterways, roads, and repeatable placement.
- [Mapped center atlas](reference.html) (serve it locally) and [data guide](docs/geodata.md): a separately attributed OpenStreetMap extract around Kadamtala, not the source of the full playable terrain.
- [Unity Editor placement helper](unity/Editor/VilWorldImporter.cs): uses imported glTF assets. It does not include a Unity runtime streamer or certify performance on a Unity device.

```sh
node tools/export-world.mjs --out ./build/spawn
node tools/export-world.mjs --out ./build/district --rect 27,19,2,2
```

## Credits and scope

[BaroviAstra](https://github.com/LazyLuigi/BaroviAstra) is an architectural reference for bounded streaming and rendering a large world in-browser. Its map, meshes, and art are not used. The browser uses [Three.js r180](https://github.com/mrdoob/three.js/tree/r180) under its [included MIT license](vendor/three-0.180.0/LICENSE). Coordinates are centered on Kadamtala for future map alignment; procedural roads, buildings and shorelines should not be used for real-world navigation.

## What has been verified

- [Starting lane render](docs/previews/walk-baseline.webp) and [overhead render](docs/previews/overview-baseline.webp), captured in Chromium with software WebGL2. These are renders from the build, not concept art.
- The export generated all 2,240 tiles from the final asset kit. A 500 × 500 m starting district imported cold into Blender 4.3.2.
- Run `node --test tests/*.test.mjs` for deterministic placement, bridge approaches, orthogonal terrain seams, portable GLBs, and mapped-data import checks.

The browser visuals are a baseline. Unity runtime and device performance, a same-hardware comparison with BaroviAstra, and close-range lighting and material polish are still open.
