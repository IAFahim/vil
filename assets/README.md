# Kadamtala · delta heritage kit

Three original game environment props. The street-facing side is **+Z** in glTF, **−Y** in Blender. One unit is a metre. Drop the object’s origin onto the ground; the ghat’s stairway descends *below* that origin, toward the water. Place that one at a cut bank, not on an unbroken flat plane.

| Model | In the mesh | Size W × H × D |
|---|---|---|
| [Chayer dokan · tea stall](models/tea-stall.glb) | Oblong service counter with kettle and glasses; bamboo rafters and cross ties; shaded open approach on the customer’s right, benches and store shelves. | 6.30 × 3.64 × 4.35 m |
| [Veranda bari · homestead](models/homestead.glb) | Corrugated hip roof, covered veranda, three entry steps, real front and side openings, two-room plan and a charpoy. The entry is left open, not painted on. | 8.10 × 4.66 × 6.65 m |
| [Pond ghat](models/pond-ghat.glb) | Nine descending stone treads (165 mm rise, 405 mm going), side cheeks, continuous mortar bed and spliced bamboo handholds. | 4.07 × 2.85 × 5.76 m |

![Actual renders of the exported glTF models](preview/kit.webp)

[Open the editable Blender file](source/delta-heritage-kit.blend) or [read the manifest](manifest.json). In Blender, expand a collection to edit the roof, trim, furniture or frames. Each asset has one material. The original base-colour, metal/roughness and tangent-space normal maps are embedded both in the GLB and in the Blender file; no texture download or plug-in is needed. Geometry is grouped by assembly, not rigged. The studio ground in the previews is presentation only. These are invented designs, not measured replicas or photographic scans.

## Rebuild and check

From the repository root, using Python 3 with NumPy/Pillow, and Blender 4.3 or newer:

```sh
python3 assets/tools/make_atlas.py build/materials
blender -b --python-exit-code 2 --disable-autoexec -P assets/tools/build_heroes.py -- build/materials assets
blender -b --python-exit-code 2 --disable-autoexec -P assets/tools/check_heroes.py -- assets
blender -b --python-exit-code 2 --disable-autoexec -P assets/tools/render_heroes.py -- assets build/hero-previews
```

The check reopens the native source and imports all three binary exports. It compares local bounds and triangle counts, checks UVs and embedded assets, exercises the full entrance and aisle with control rays, and probes all nine pond-landing treads. These checks are not a collision system, a device performance benchmark or an assertion of building-code compliance.
