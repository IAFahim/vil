# VIL · River Country

An explorable 3D environment inspired by Kadamtala, Pirojpur, Bangladesh. The world measures **14 × 10 km (140 km²)**, split into 2,240 250 m tiles. The region is procedural; it is not a survey or a claim that all 140 km² are individually hand modeled. The starting neighborhood has original, editable assets for a tea stall, homestead, and pond landing.

![In-game render of the covered canal market in River Country](docs/previews/canal-market.webp)

## Walk the village

Run `python3 -m http.server 8000` in this folder and open `http://localhost:8000` in a WebGL2 browser. No build step or CDN connection is needed. Click **Enter walk**. Use WASD/arrows to move, drag or capture the pointer to look, and Shift to move faster. **M** opens the travel atlas, **F** switches to the overhead view, **H** returns to the starting area, and **L** changes the lighting. Touch controls appear on touch devices. **G** opens the canal approach, **B** shows the bank from the lane, and **Q** switches from Balanced detail to High with plant detail and local water reflections. Open **M** and choose **Riverside school**, **Canal market**, or **Kashbank hamlet**. Kashbank starts on West Levee; follow the raised path west into the shared court.

## Preview branch: Canal Market

These changes are in `preview/village-fixes`, not on the live GitHub Pages site. From a local checkout of this branch, open [the grove preview](http://localhost:8000/?haat-north-grove=1), press **M**, and choose **Canal market**. The added grove and a reused Delta homestead sit across the canal, visible through the market openings. The grove is a browser-preview layer, not part of the Unity export.

![Same in-game view before and after the roof casts a softer indirect shade across the market aisle](docs/previews/market-aisle-light-preview.webp)

The market now distinguishes open daylight from shade under the zinc roof. Its close-range walk route and submitted geometry were unchanged in the paired browser run. The preview is not yet a finished village or a visual match for the references.

![Before and after in the game at the canal bank and Riverside School’s new garden](docs/previews/canal-school-material-preview.webp)

Canal Market’s bank now changes from damp silt at the waterline to drier ground above it. At **Riverside school**, walk from the road past a shaded bottle-gourd trellis and two teaching beds to the classroom or ramp. The school garden and paths are included when you export tile `33,30` with the existing glTF exporter.

![Balanced lighting before and after near-bank canal reflections](docs/previews/balanced-canal-water-preview.webp)

In Balanced detail, the near canal now reflects the real grove and sky, with moving ripples. The reflection stays off inland; the live Pages build is unchanged.

### More places to walk in this preview
 
- **Canal Market:** [look inside the working rice bay](assets/canal-market/README.md) for the woven mat, grain sack, scoop, and tin measure. The same editable and portable model is included.

- **Home:** cross from the road to the tea stall over a fitted entrance, now flanked by shallow drains and damp ground.
- **Kashbank hamlet:** from the Atlas arrival, follow West Levee south about 13 m and look east to see standing rice, stubble, straw sheaves, and the irrigation edge.
- **Kashbank sorting porch:** follow the clay-and-brick fork off the levee toward the shaded workbench and house threshold. [See the matched in-game comparison](docs/previews/kashbank-sorting-porch.webp).
- **Riverside school wash yard:** the east ramp now leads to a shaded brick basin with working space, a hand pump and a planted rainwater catchment. [See the matched in-game comparison](docs/previews/riverside-school-wash-yard.webp). The model is included in tile `33,30`.
- **East River hogla yard:** walk off the union-road bridge shoulder into a shaded sorting and drying yard with woven mats and a rooted wetland edge. [See the matched in-game comparison](docs/previews/east-river-hogla-yard.webp). Export tile `45,28` for the yard.
- **Across the village:** default broadleaf trees now have three seed-selected crown forms and connected branches. Existing tree positions and collision footprints are unchanged.

- **Weaving court:** choose **Atlas → Weaving court** (or the northeast diamond). You arrive on the union road facing the house. Follow the earthen path to its door or branch toward the loom. The court at **E 12,374 m / S 1,408 m** has an actual sheltered handloom, dyed cloth, and a continuous footpath from the road to the house. [See the in-game comparison](docs/previews/northeast-weaving-court.webp). Export tile `49,5` for the playable court and its host house.
- **Canal Haat opposite bank:** bamboo, sedges, and grasses follow the waterline across from the boardwalk. [Compare the same in-game view before and after](docs/previews/haat-opposite-bank.webp).
- **Canal Haat inland view:** a mixed orchard, banana groups and two work sheds now sit behind the north canal bank. [See the matched in-game boat view](docs/previews/haat-orchard-horizon.webp).
- **Canal Haat silt shelves:** small mud deposits and runoff gaps break up the opposite shore without changing the walkable bank. [See the in-game comparison](docs/previews/haat-silt-shelves.webp).

![In-game preview: tea stall entrance, Kashbank rice plots, and a koroi crown](docs/previews/kiosk-rice-koroi.webp)

## Take it into your game

- [Environment export and import instructions](docs/export.md): self-contained glTF 2.0 chunks and placement data, with selectable bounds. Start with a single district before exporting the region.
- [Close-up tea counter](assets/tea-counter/README.md): original steel, glass and cane detail. The [matched in-world view](docs/previews/tea-counter-close.webp) shows the optional bank detail; add `?tea-detail=1`, press **B**, and walk up to the counter. The default kiosk and region archive are unchanged.
- [Bank plants and mango tree](assets/flora/README.md): editable, game-scale near-field vegetation, with a lower-detail shade tree.
- [Authored GLB buildings and environment props](assets/models): reusable assets in metre units.
- [Canal haat](assets/canal-market/README.md): a walk-in market with eight stalls and its own editable source. Visit it from the atlas and walk across the vendor hall from the street ramp or canal stairs.
- [Kashbank River Court](docs/kashbank.md): three furnished walk-in homes, a net-mending shed, and connected dry approaches on the West Tidal Reach. Editable Blender and portable GLB are included.
- [Riverside school](assets/districts/riverside-school/README.md): a reusable three-classroom campus with an open assembly pavilion. Visit it from the atlas and enter all three classrooms from the verandah.
- [Editable Blender source](assets/source/delta-heritage-kit.blend): original meshes and materials.
- [School shade and the working canal landing](docs/district-context.md): ramps, a market loading route, the timber dock, and a moored dingi.
- [School and market district guide](docs/secondary-districts.md): walking routes, actual terrain placement and import cells.
- [Terrain and procedural world model](docs/world-model.md): metric coordinates, waterways, roads, and repeatable placement.
- [Mapped center atlas](reference.html) (serve it locally) and [data guide](docs/geodata.md): a separately attributed OpenStreetMap extract around Kadamtala, not the source of the full playable terrain.
- [Unity Editor placement helper](unity/Editor/VilWorldImporter.cs): uses imported glTF assets. The [optional tile window](docs/unity-streaming.md) is tested in portable C# with adapter stubs; it has not been run in the Unity Editor or on a device.

```sh
node tools/export-world.mjs --out ./build/spawn
node tools/export-world.mjs --out ./build/district --rect 27,19,2,2
```

## Credits and scope

[BaroviAstra](https://github.com/LazyLuigi/BaroviAstra) is an architectural reference for bounded streaming and rendering a large world in-browser. Its map, meshes, and art are not used. The browser uses [Three.js r180](https://github.com/mrdoob/three.js/tree/r180) under its [included MIT license](vendor/three-0.180.0/LICENSE). Coordinates are centered on Kadamtala for future map alignment; procedural roads, buildings and shorelines should not be used for real-world navigation.

## What has been verified

- Current model renders: [walk](docs/previews/walk.webp), [pond steps](docs/previews/canal-landing.webp), [bank in Balanced](docs/previews/bank-overlook.webp), [bank in High](docs/previews/bank-overlook-high.webp) and [overhead](docs/previews/overview.webp). The [browser checks](docs/browser-checks.md) cover the dry nine-step descent, deep-water stopping boundary and streamed travel.
- New walkable districts: [school courtyard](docs/previews/riverside-school.webp), [classroom](docs/previews/classroom-door.webp), [market entrance](docs/previews/canal-market.webp), and [vendor aisle](docs/previews/market-interior.webp).
- Baseline: [starting lane render](docs/previews/walk-baseline.webp) and [overhead render](docs/previews/overview-baseline.webp), captured in Chromium with software WebGL2. These are renders from the build, not concept art.
- An earlier full-region export generated and verified all 2,240 tiles; it predates the school and canal market. The current exporter includes the school, market and Kashbank River Court. A 500 × 500 m starting district imported cold into Blender 4.3.2.
- Run `node --test tests/*.test.mjs` for deterministic placement, bridge approaches, orthogonal terrain seams, portable GLBs, and mapped-data import checks.

Four updated starting-district tiles reopened in Blender, and an expanded 12-tile test verified the 17 joins around the pond. Unity runtime and device performance, a same-hardware comparison with BaroviAstra, and close-range lighting and material polish are still open.
