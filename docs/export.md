# Take the world into Blender, Unity or another engine

The exporter writes **real mesh geometry** in binary glTF 2.0. No GIS, proprietary dataset, external image host or browser is needed to generate it. This is a deterministic Bangladesh-inspired environment, not surveyed village topography. A world extent is not a promise of hand-authored detail.

The [starting-district recipe](../examples/starting-district) produces four neighboring GLBs; their scene positions are already correct. Run the commands below from the repository root (Node 22+):

```sh
# The 250 m tile containing the starting point
node tools/export-world.mjs --out ./build/spawn

# Four neighboring tiles, by tile index. Rectangles use x,z,width,height.
node tools/export-world.mjs --out ./build/district --rect 27,19,2,2

# Individual, noncontiguous locations
node tools/export-world.mjs --out ./build/selected --tile 0,0 --tile 55,39

# All 56 × 40 tiles (2,240), covering 14 × 10 km = 140 km²
node tools/export-world.mjs --out ./build/region --all

# A richer terrain bake for a neighborhood, not a new survey
node tools/export-world.mjs --out ./build/near --tile 28,20 --segments 64 --texture 256
```

The default tile starts with 32 × 32 ground quads and a 96 × 96 generated albedo texture. The two tiles that meet at the ghat add 0.25 m local axis samples around the stairs and bank. The default browser and export use the same ground positions and triangle splits there. Additional outer points are stitched to the neighboring coarse edge rather than opening a seam. `--segments` accepts 4–256; the texture size accepts 8–1024. Fine paths and small waterways can disappear at lower resolutions. Nearby tiles should have the **same grid resolution** so shared edges stitch. Pick a new export directory for each selection; `--overwrite` replaces named output files without deleting unrelated files, and the manifest is written last. A partially completed directory without a fresh manifest is not a complete export. Use `world.json` to enumerate the current export, not a filesystem glob.

**What travels:** tile-local terrain vertices, shared heightfield normals, coordinate-aligned UVs and an embedded terrain texture; a separate planar delta water surface clipped to banks at the sampled resolution; and shared village, boat, bridge and vegetation meshes instantiated at placements. Near the starting neighborhood, the three detailed assets in the authored kit (homestead, tea stall and pond landing, each with multiple editable parts) replace its lower-detail counterparts, including its packed base color, normal and material atlas. Each GLB embeds its materials and images. Models and paths are assigned to the tile containing the model origin, and can extend over a boundary. Import adjacent tiles for the surrounding land rather than expecting the neighboring terrain in the owner’s file. Per-tile JSON retains stable IDs, world positions, types and orientation for your own substitutions. The remaining settlements use lightweight distance models. There is no automatic game-physics collision bake or dynamic water simulation. Preserve repository attribution for any future sourced additions.

**Coordinates:** one unit is one metre; X east, Y up, Z south; [0,14000] × [0,10000] in X/Z. Each GLB has an identity scene root and a translated tile node. Do not apply the tile offset again. All assets use standard glTF materials; appearance will also depend on your engine's lighting, tone mapping and textures.

**Blender:** File → Import → glTF 2.0, select one or several tile GLBs. Blender handles glTF’s Y-up conversion; import all at their original transforms. Test a 2 × 2 region before a 2,240-tile import. Set the camera clipping/floating origin for large coordinate values. Retain separate meshes to author collision, materials or game logic. See `world.json` for per-file byte counts and SHA-256 checksums.

**Unity:** install a glTF 2.0 importer with Unity Editor project-asset import (for example [Unity glTFast](https://docs.unity3d.com/Packages/com.unity.cloud.gltfast@6.0/manual/index.html)). Copy a selected export's entire directory, including `world.json` and `tiles/`, into `Assets/`. Copy `unity/Editor/VilWorldImporter.cs` into an `Assets/Editor/` directory. When import completes, run **Tools → VIL → Place exported GLB tiles into open scene** and choose the copied manifest. The script references imported model prefabs rather than rebaking them; the importer handles handedness. It does not create a project or change your render pipeline. For a local observer-based preview using manually imported prefabs, see the [optional Unity tile window](unity-streaming.md). For actual full-region asset unloading, add zone loading or Addressables in your game. If you use an importer that doesn't expose the GLB as a GameObject asset, import the tile files into a scene manually. Unity Editor/device verification is distinct from Blender and export verification.

**Verification:** `node --test tests/export.test.mjs` checks exact adjoining positions/normals, embedded/portable GLB data, checksum integrity, deduplication, and the real starting district’s authored assets. `node tools/verify-world.mjs build/region` cold-reads the complete chosen export, checks hashes against source assets and placement files, validates unique feature IDs, and tests both height and normals on every adjoining border. With Blender installed, this repeats the editor cold file check (from the repository root):

```sh
blender -b --factory-startup --disable-autoexec --threads 1 --python-exit-code 1 \
  --python tests/blender-export.py -- build/district
```

It verifies imported terrain bounds in metres, every authored instance, triangle counts, materials' packed textures, and nonempty meshes. This is file-format verification, not a Unity frame-rate or playability certification.

In the original full default-resolution baseline bake (before the landing refinement), the exported region comprised 2,240 GLBs totaling 216,324,580 bytes, with 4,587,520 ground triangles, 131,644 water triangles and 65,447 unique placements. The validator found 4,384 matching shared borders and no omitted tile; the four starting tiles subsequently cold-opened together in Blender 4.3.2 with 22 packed images. The full bake took 56.1 s on the test Linux host. This measures offline export time only, not device frame rates.

In revisions with the placed Riverside Learning Court and Kadamtala Canal Haat, their native GLB mesh parts, school door pivot transforms, packed texture maps and shaped access paths are included. School is owned by tile `33,30`. Market is owned by `27,8` and part of its approach sits on the land of `27,7`; select both for the connected site, for example `node tools/export-world.mjs --out build/market --tile 27,7 --tile 27,8`. The scene keeps static default door poses and editable part transforms, not interaction code or game colliders.

[Kashbank River Court](kashbank.md) is owned by tile `7,25`. Its 26 native meshes include both walkways; the exporter does not generate another approach over the original. Select adjacent tiles for the levee and river, for example `node tools/export-world.mjs --out build/kashbank --rect 6,24,3,3`. The browser navigation contract remains separate from the imported glTF meshes.

### Bridge approaches

The default export adds local triangles at bridge ends instead of raising the resolution of the entire region. Use the actual terrain mesh when checking a crossing; the road height function alone cannot tell you whether there is a gap under the deck.

Run `node --test tests/bridge-export.test.mjs` for all 41 bridges. At 32 terrain subdivisions, 2,234 probes across three walking lanes and ten tile-boundary crossings found a maximum surface-height error of 9 mm (rounded up), down from 1.49 m; the maximum deck-to-bank step 5 cm beyond a deck was 3 mm (rounded up). A separate Blender 4.3.2 import of the West Tidal tile checked 393 physical surface intersections. This improves export geometry; it does not install Unity colliders or certify a character controller.

Against the same pre-fix full world, 65 of 2,240 GLB files changed. Total GLB size rose from 222,471,724 to 227,694,684 bytes (+2.35%); all 4,384 shared terrain borders passed and all placement files were identical.

### Include the Bokul Uthan school preview

To include the authored shell and pivoted hardware in the actual tile GLBs, add
`--bokul`. Use `--bokul-interiors` **instead** to include the independently
named classroom/wash furniture node as well. The stock export without either
switch is unchanged.

```sh
node tools/export-world.mjs --out build/bokul --rect 13,27,1,2 --bokul
node tools/verify-world.mjs build/bokul
```

Bokul's parts are embedded in the owner GLB `tiles/13-28.glb` only; the adjacent
`13-27` tile supplies the existing north road. For full regional coverage, use
`--all --bokul`. Import both local GLBs with the same Unity workflow above.
Do not also import the separate raw campus GLBs as scene objects; that creates
a duplicate campus. The tile import preserves metre positions, texture bytes,
and separate transforms, not the browser's movement, colliders or door
interaction. A real Unity Editor/Player run is still required to validate
native appearance, controls and performance.
