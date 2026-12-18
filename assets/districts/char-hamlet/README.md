# Kashbank River Court

An original, char-inspired Bangladeshi river hamlet. Three walk-in households face a raised shared courtyard: a lime-washed hipped home, a weathered blue tin home, and a cane-sided net-mender's home. Their verandas open onto a work shelter, a shaded seat, a handpump and a jute drying mat. The model includes open doors with physical jambs and thresholds, partial interior partitions, timber and bamboo structure, yard tools, and brick steps. It is not a surveyed settlement.

| Download | Use |
| --- | --- |
| [Editable Blender source](kashbank-river-court.blend) | Metre units, named building/ground/prop collections, original textures packed. |
| [Textured GLB](kashbank-river-court.glb) | Portable glTF 2.0, metres, +Y up, no external asset paths. Verify with [the manifest](manifest.json). |
| [Site and walking data](design/layout-site.json) | Grade, footprint, approach mesh stations and three house/porch plans. |
| [QA receipt](design/site-proof.json) | Site pins, physical checks, navigation sweep, and the rejected first bank track. |

## Site and access

- West Tidal Reach, east bank of VIL's `west-tidal` river beside `west-levy`, about 5.29 km from default spawn. The asset is not part of the school, canal haat or ghat installations.
- World anchor: **X 1868.797 m, Y 2.724 m, Z 6282.000 m**, yaw **+π/2**. This is tile **(7,25)**, flat index **1407** in VIL's 56-column world. Local **+Z** faces the levee/east, **−Z** faces the river/west. The model origin is the local ground datum, not the courtyard surface.
- The court surface is at world **Y 3.370 m**, around **0.61–0.67 m** above the terrain underneath. A **24.89 m** graded levee approach joins the road shoulder. Four approximately **152 mm** risers descend to a **7.80 m** riverward path; that path ends on dry ground near the bank, not in the water. Both transitions fit the measured procedural triangle surface without modifying VIL's terrain.
- The fictional comparison uses ordinary mapped water at **Y 0.60 m** and an illustrative higher-water scenario at **Y 3.00 m**. These are scene heights, not a flood prediction or a guarantee of real-world safety.

## Optional engine placement

Mount the GLB only for tile `7,25`: translate to the exact origin above, then yaw **+π/2** about world Y. `navigation.mjs` provides `makeNav(layout)` with `tileFloor(localX, localZ)`, `worldFloor(worldX,worldZ)`, local `blocked(localX,localZ,radius)`, `toLocal`, `toWorld`, and a defensive copy of world-oriented collider boxes via `getSolids()`. Outside this asset's authored walking surfaces `worldFloor` is `null`; the host engine retains its ordinary ground, water and collision logic there. A host should use the scoped collider plus the existing world obstacle checks, not turn off normal collision. The banks remain dry or stepped; no water crossing is defined here.

The VIL viewer exposes this model as **Kashbank hamlet** in the Atlas and streams it off West Levee. Its authored grades and collider boxes apply only while the model is visible. The default starting district is unchanged. See [walking and export notes](../../../docs/kashbank.md) for the route and validation scope. No Unity Editor, mobile performance claim or game-ready certification follows from the Blender and browser checks.

## Reproduce and verify

From this folder, with Python/Pillow/NumPy, Node.js, and Blender 4.3 available:

```sh
maps=$(mktemp -d)
python3 tools/paint_atlas.py "$maps"
blender --background --disable-autoexec --python-exit-code 2 \
  --python tools/build_hamlet.py -- "$maps" .
blender --background --disable-autoexec --python-exit-code 2 \
  --python tools/check_hamlet.py -- .
node tools/test-navigation.mjs
node tools/verify-site.mjs /path/to/56c01f3-checkout /path/to/a9f033a-checkout
```

The geometry check cold-opens the saved Blender scene and the separately imported GLB. It probes both approaches, the actual stairs, three open house entries and the work area, checks actual walls/roofs, and requires matching mesh, triangle, and probe counts. The navigation test also checks a finite-radius route from the roadside through the main court and down the dry-bank steps. `tools/extract-context.mjs` can regenerate the terrain excerpt from the newer pin; `tools/render_hamlet.py` uses it for the previews. The terrain, levee-road presentation overlay and preview lighting are not baked into the GLB.

## Design context

The raised earth house platforms draw on the [Chars Livelihoods Programme's first-party impact report](https://assets.publishing.service.gov.uk/media/57a09de640f0b652dd001c1a/achieving_impact.pdf#page=13) and the [Housing and Building Research Institute's guidance on rural floodplain and char housing](https://www.hbrcbd.org/wp-content/uploads/2023/12/standard_guideline_for_rural_housing_in_disaster_prone_areas_bangladesh1.compressed_0.pdf#page=124). The riverbank setting is informed by the [published Jamuna field study](https://hess.copernicus.org/articles/22/5159/2018/hess-22-5159-2018.html). These references guided the design; the meshes and texture atlas were authored for VIL, not copied from them.
