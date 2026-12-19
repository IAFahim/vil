# Bokul Uthan School & Flood Refuge
VIL playable campus preview. Fictional rural Pirojpur-style school and flood refuge; not a real-site survey, emergency plan, or accessibility/structural certification.

The 48 × 11 m G+2 bar has an open assembly court and raised north galleries. The separated west annex contains wash and service rooms. The two stair towers have separate routes to each gallery and the guarded roof. The east ramp rises 2.6 m across two separate 18.2 m runs, with a flat turn and level connections. The upper gallery is 5.18 m absolute. The generated concept informed materials and massing, but its stepped ramp was rejected.

## Immutable asset candidates
- `Bokul-Uthan-School.blend`: editable Blender 4.3.2 collections, local cameras and packed textures.
- `bokul-campus-shell.glb`: campus, circulation, trees and courtyard, 26,056 triangles and 49 draw primitives; three embedded original textures.
- `bokul-campus-hardware.glb`: gates, door leaves, jambs and window furniture (6,648 triangles), including separately pivoted gates and doors. Window meshes are visual; full window mechanics are not implemented.
- `bokul-campus-interiors.glb`: optional classroom and wash furniture (8,964 triangles), same local space.
- `measured-plan.json`: local GLB X east, Z south and Y absolute height in metres. VIL placement offset (3295.299321, 0, 7057.453837), rotation 0. Owner tile (13,28). The 27 m approach follows `spur-profile.json`.
- `build_bokul.py`: original editable geometry/texture source. Rebuild locally as `BOKUL_NO_WORKBENCH=1 blender -b -P build_bokul.py -- "$PWD"`.
- `circulation-check.json`: independent cold Blender triangle-space acceptance on the exact R3 shell and both sidecars, against the exact local terrain meshes. The report distinguishes this from a gameplay or building certification.

No new road, floodwater or private content is distributed. This package is not a production install. It makes no Unity player traversal, hardware FPS, physical safety or release-readiness claim. The browser preview supports multilevel walking on the exact campus geometry. Keyboard traversal was verified from ground level up the east ramp to the first raised gallery and back; using Overview without moving preserves the current floor. Free map travel into the campus lands at the road entrance. Stair and roof routes passed an offline geometry check, but were not all walked in the browser. Interactive gate and window controls are not integrated.

![Bokul campus from the road in the VIL viewer](road-in-world.png)

[Keyboard walk evidence](browser-walk.json) · [Reached courtyard](walked-court.png) · [Exact editable Blender render](native-road-approach.png)

## Open the preview
Serve the repository as described in the root README. In the VIL viewer press **M**, then select **Bokul school (preview)**. Walk on the existing union road across the tile boundary, turn onto the new school lane, and enter through the open north gate. Cross the courtyard toward the east side and follow both ramp runs to the gallery. Do not use the preview as a building or safety plan.

The browser smoke test is `node tests/viewer-bokul-preview.mjs . build/bokul-browser` with Playwright and Chromium installed. The editable Blender file includes original packed textures. The separate GLBs share the same units and origin; the furniture GLB can be omitted when importing the campus into another engine.

## Architecture references
- [JICA: multipurpose cyclone shelters after Cyclone Sidr](https://www.jica.go.jp/english/overseas/bangladesh/activities/activity14_01_01.html)
- [LGED: multipurpose shelter project](https://oldweb.lged.gov.bd/ProjectAbout.aspx?projectID=309)
- [World Bank: project profile and program references](https://documents1.worldbank.org/curated/en/099514001022413953/pdf/IDU17109bb0e1d83f14af11a9e81883239ca2d54.pdf#page=129)

Sources informed local building types and uses only. No source architecture drawings, photos or asset bytes were copied.
