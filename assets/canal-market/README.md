# কদমতলা হাট · Kadamtala canal haat

An invented, walk-in weekly market hall for the canal district. Goods and fittings are actual geometry: river fish on bamboo trays, tied sacks of rice, produce, spice pots and a hanging balance. The four Bengali bay signs read **মাছ** (fish), **চাল** (rice), **সবজি** (vegetables) and **মসলা** (spices).

![Exterior and interior of the exported canal market](preview.webp)

![At the rice bay in the playable hall](rice-corner.webp)

[Self-contained game model](kadamtala-canal-haat.glb) · [Editable Blender source](kadamtala-canal-haat.blend) · [Bounds and hashes](manifest.json)

The raised hall has eight trading pitches. At the canal-side rice bay, an open jute sack, a metal measuring pot and a woven *kula* (a winnowing tray) sit on a frayed reed mat. The floor shows where loose husks have been swept back from the aisle. The props are a single editable mesh and the material is generated locally; no third-party image is used. Zinc-clad roofs slope away from a raised, open ridge lantern. Both long and cross aisles are open. The centre and both outer canal stairs lead to open aisles, and the short ends have their own steps. The street-side ramp climbs 468 mm over 6.3 m. The roof does not need to be hidden to enter. See [district routes and export](../../docs/secondary-districts.md) for the playable placement.

- **Placement:** ground the origin at grade. +Z faces the canal and −Z faces the street. Reserve roughly 27 × 12 m, allowing extra clear terrain beside all three sets of steps and the ramp entrance. The market is intended to be placed *beside* water rather than floating over it.
- **Geometry:** 15,807 triangles, eight role-named mesh nodes, three materials, metre units and five embedded material/sign images. Assemblies such as trade fittings can be edited separately. No proprietary model, third-party photo or external texture file is required. The sign typography is rasterized locally using Noto Sans Bengali. No font file is distributed.
- **Verification:** a newly opened Blender source and a separately imported GLB pass 24 aisle ray checks, 21 floor supports, 27 stair supports, 93 ramp supports plus overhead probes, 18 deck-to-interior supports plus overhead probes, and 42 side-stair/aisle supports plus 24 body-space rays. The control test hits a solid vendor counter. This is a geometry check, not formal accessibility approval or a device frame-rate certification.

## Rebuild

Start from the repository root with Blender 4.3+, Python, NumPy, Pillow with complex-text shaping, and Noto Sans Bengali installed. The first command takes its PBR maps from the original tea-stall kit and paints the Bengali shop signs.

```sh
python3 assets/canal-market/tools/surfaces.py assets/models/tea-stall.glb build/market-maps
blender -b --python-exit-code 2 --disable-autoexec -P assets/canal-market/tools/build_market.py -- build/market-maps assets/canal-market
blender -b --python-exit-code 2 --disable-autoexec -P assets/canal-market/tools/check_market.py -- assets/canal-market
blender -b --python-exit-code 2 --disable-autoexec -P assets/canal-market/tools/render_market.py -- assets/canal-market build/market-previews
```

A different Bengali OpenType font can be passed to the first command as the third argument.
