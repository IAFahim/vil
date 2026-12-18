# School and canal market

Open **Atlas** (M) and choose **Riverside school** or **Canal market**, or select their gold map markers. They load only when selected or approached; starting at the bazaar does not download either model. Both are original, fictional Bangladeshi districts on the procedural VIL landscape, not surveys.

| District | Origin X, Y, Z (m), yaw about +Y | Owner tile | Walkable features |
|---|---|---|---|
| [Riverside Learning Court](../assets/districts/riverside-school/) | (8433, 3.096950, 7672), −1.4708 rad | `33,30` | Courtyard, assembly pavilion, raised verandah, three furnished classrooms, front stairs and a side ramp |
| [Kadamtala Canal Haat](../assets/canal-market/) | (6880, 2.629369, 2006), 4.31969 rad | `27,8` | Street ramp, long and cross aisles, both market ends, three canal entrances and the outdoor circulation |

## Access

- **School:** Both dirt paths reach the local lane. The central approach leads into the courtyard, then up four 150 mm steps. The second path reaches the side ramp at local `x=11.70, z=9.65`; the dirt continues to z=9.15 where it meets the exposed ramp. Follow it to the verandah and turn left. Classrooms enter at `x=−7.10, 0, +7.10` and `z=−1.18`; the central aisles extend to `z=−5.95`. Approach the assembly court from the side at `z≈7.4` to walk between benches.
- **Market:** The street trail branches to the end steps and to the ramp. Follow the ramp inward toward decreasing local X at `z≈−5.52`, then turn into the cross-aisle. Its first 0.65–0.66 m lies below this site's grade, so the model doesn't float on the sloped site and there is no toe lip. The path continues to `x=7.98`, where the actual ramp is above the path. On the canal side, walk up at local `x=0` or `x=±11.83` (via the open end aisles). The previous two outer stairs faced the back of vendor screens and had no connecting path; the screens are retained and the stair runs now lead around them.

## Import

From the project root:

```sh
node tools/export-world.mjs --out build/secondary --tile 27,7 --tile 27,8 --tile 33,30
node tools/verify-world.mjs build/secondary
```

The market's ownership and art lie in `27,8`; include `27,7` because its terrain supports part of the approach. Default browser and GLB output use the same metre transforms and triangulated grade ribbons (12 mm above rendered terrain). Exporting with a different subdivision count grades the ribbons to that exported terrain without altering the model transforms. School wing doors preserve separate pivot nodes in their open pose. Browser walking uses surface-height and obstacle masks checked against the GLB. The meshes are separate and editable in Blender; the export does not include game collision components, a navmesh, moving doors or lighting. No Unity-device throughput, accessibility, or flood-structure certification is implied.

## Reproduce

`node --test tests/districts.test.mjs` verifies a single tile record per district, terrain/road/water exclusions, shared footpath winding, actual GLB support and headroom on walk routes, furniture denial, and both old/new canal-stair cases. The existing procedural tree beside the market remains in the scene: the full canopy and distance model have no triangle-bounds intersection with the market. An injected tree shift produces real intersections, so the clearance check can fail when appropriate.
