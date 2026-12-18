# The haat approach: field, yard and canal

An original planted landscape for the northern canal market. It uses the existing market, loading stairs, dingi and weighing shelter, not a new building or a new waterway. The school, the starting tea kiosk, and the opt-in tea detail mode are unchanged.

- **From the village road:** Two low bamboo screens sit on a raised earthen lip and guide the turn toward the market. Bananas follow that line and give a lower layer beneath the existing palms. The dirt path stays open.
- **At the working landing:** Approximately 25 m of planted bench follows the sampled banks in three reaches, with a deliberate gap for the stairs and the view of the boat. Sedge bands start above water. Short, partly buried brick toes protect the modeled bank edge beside the approach. They are a fictional maintenance detail, not a flood-engineering design.
- **Beyond the weighing shelter:** Five low vegetable beds rise out of the field, with visible furrows and staggered growth. Higher banana groups mark the point where the footpath and cultivated verge meet. Geometry and palette are made from local rules; no reference image or outside texture is baked into the scene.

## What changes in the game

Only tile owners `27,7` and `27,8` gain an arrival mesh. The original feature records, world seed, terrain normals, water, roads and district placements are unchanged. Browser rendering uses one geometry draw per visible owner, with a smaller version entering at 55 m and a 64 m exit threshold to avoid flicker. The two near meshes contain 7,368 triangles; the distance meshes use 4,472 (39% fewer) with the same collision bounds. Neither asset is present on the starting-area tile window.

The dry screen and stems physically block crossings. All previously walkable arrivals, trade aisles, wheelchair-style geometry routes and the stairway remain physically open. The planted earth outside the marked walkway is scenery rather than a separate ground-height system; the field is not a worked-soil simulator. The baked GLBs carry the colored geometry, not browser collision logic or Unity gameplay components.

## Take the scene into Blender

```sh
node tools/export-world.mjs --out build/haat-arrival --tile 27,7 --tile 27,8
node tools/verify-world.mjs build/haat-arrival
node --test tests/haat-arrival.test.mjs tests/district-context.test.mjs tests/districts.test.mjs tests/export.test.mjs
```

Import both `.glb` files at identity; their placement is already embedded. The whole terrain remains 140 km². The new art is a local treatment of the 0.125 km² pair, not hand-built detail across the whole region, a surveyed site, or a promised Unity frame rate.

## Matched browser views

[Road approach](previews/haat-street-to-market.webp) · [Growing beds](previews/haat-growing-beds.webp) · [Route and render checks](qa/haat-arrival-browser.json)

In the matched Chromium test, the starting area stayed at 79 draws and 199,751 triangles. Up to two additional draws appear at the market. The keyboard traversal reaches the loading dock through all nine stair treads and returns along the same route.
