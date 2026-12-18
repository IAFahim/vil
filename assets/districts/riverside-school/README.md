# Riverside Learning Court

An original single-storey school campus for the fictional Kadamtala world, not a survey of a named school. Three classrooms open onto a deep raised veranda; a separate, open-sided bamboo pavilion shades the west end of the assembly court. Opposing window openings ventilate each classroom. The packed material atlas supplies lime plaster, burnt brick, tin, timber and painted frames; no stock models or external textures are needed.

[Game model (GLB)](riverside-school.glb) · [Editable Blender scene](riverside-school.blend) · [Exact build measurements and hashes](manifest.json)

![Courtyard, pavilion, veranda and eastern ramp, rendered from the GLB](courtyard.webp)
![Gallery entrance and shaded assembly pavilion, rendered from the GLB](veranda.webp)

## Geometry and interaction

One unit is one metre. Binary glTF is +Y up, +Z frontage; in Blender the frontage is −Y. The model measures **24.11 m wide × 17.48 m deep**; its roof reaches **5.681 m above grade**. The local origin is grade, not the bounds' centre. The 0.60 m raised floor is a design response to surface water, not a certified flood level. The roof is pitched and has no occupiable roof deck.

| Route or part | Local glTF position and behavior |
|---|---|
| Courtyard entrance | At x=0, z=+9.95, through the open front edge. |
| Stair to gallery | x=0, from z≈+2.86 toward +1.26. Four 150 mm nominal rises and 400 mm goings; width 3.10 m. |
| Ramp | Enter at x=+11.70, z≈+9.65. Proceed toward −Z for 8.40 m, up from y=.019 to y=.60 (6.9% grade). Turn left onto the gallery at z=.35. The slope and deck are real geometry. |
| Classrooms | Enter at x=−7.10, 0 or +7.10 and z=−1.18. The clear aisle runs to z=−5.95 between desk blocks at x=center±2.00 m. |
| Doors | Three distinct mesh nodes, with pivots at the left jamb; default 89° open. Bind each engine's local-up hinge rotation to simulate an opening. No engine script or colliders are baked in. |
| Pavilion | Under the roof at x≈−7.5, z≈+6.4, with a clear central crossing and benches to either side. |

**Proposed world site, not an assertion of placement:** (8,433 m east, 7,672 m south), yaw −1.4708 rad, grade y≈3.121 m. In the current procedural world, 3,570 footprint samples found 3.0750–3.1085 m ground, at least 30.93 m shoreline clearance and 4.90 m road-edge clearance. The envelope did not overlap other sampled feature envelopes. Separate straight 0.70 m-wide approaches reach the modeled local-ns-5 lane after 6.25 m from the courtyard and 5.50 m from the ramp. Recheck after world changes; bind a real apron and floor collision in the target renderer before calling the site integrated or playable.

## Build and test

Run in this folder with Blender 4.3+ and Node 22+:

```sh
blender -b --disable-autoexec --python-exit-code 2 -P build.py
blender -b --disable-autoexec --python-exit-code 2 -P verify.py
blender -b --disable-autoexec --python-exit-code 2 -P render.py
node check-placement.mjs 8433 7672 -1.4708
```

The test opens both the native file and the exported GLB from disk, compares true bounds and triangle counts, verifies packed material images, measures support and overhead clearance at 1,512 positions **per format**, and checks the wall behind each chalkboard. The three entrances admit a 0.47 m-wide sampled route when open; actual shut-door controls block all three. Furniture, the rear wall and a road-overlap site provide negative controls. This is an asset test, not a Unity performance or accessibility certification. Render previews use temporary presentation lights and ground, not extra model geometry.

## Architectural sources

[Spatial Architects' Bangladesh Fael Khair schools](https://spatialarchitectsbd.com/Architecture/fael-khair-school-cum-shelter/) informed the principles of raised access, shaded communal space and cross ventilation. [Anna Heringer's account of METI School](https://www.anna-heringer.com/projects/meti-school-bangladesh/) informed the attention to locally familiar materials and daylight. This smaller riverside plan, geometry, textures, emblem and furniture are original; neither project's drawings, photographs or site data are incorporated.
