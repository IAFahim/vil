# Move through a local tile selection in Unity

[`VilTileWindow.cs`](../unity/Runtime/VilTileWindow.cs) is an optional runtime helper for **Unity 2022.3 or Unity 6**. It places a small set of already imported GLB prefabs around an observer. It has **no package dependency** itself. Use your Editor-compatible version of `com.unity.cloud.gltfast` or another glTF importer that preserves node transforms. [Unity glTFast's installation guide](https://docs.unity3d.com/Packages/com.unity.cloud.gltfast@6.0/manual/installation.html) covers Editor package setup; its [Editor import guide](https://github.com/Unity-Technologies/com.unity.cloud.gltfast/blob/main/Packages/com.unity.cloud.gltfast/Documentation~/ImportEditor.md) explains imported model prefabs.

1. Export the 500 × 500 m starter area: `node tools/export-world.mjs --out build/district --rect 27,19,2,2`.
2. Copy the resulting folder into `Assets/VIL/District/`. When the GLBs finish importing, copy `VilTileWindow.cs` into `Assets/VIL/Scripts/` (not under `Editor`). Do **not** also place these same tile prefabs in the scene with the static editor helper.
3. Add `VilTileWindow` to a new empty GameObject at the origin (rotation zero, unit scale). Assign `world.json` as **Manifest**, your camera or player transform as **Observer**, and four **Models** entries with the imported GLB asset, not objects from the Hierarchy:

   | X | Z | Model main asset |
   |--:|--:|---|
   | 27 | 19 | `tiles/27-19.glb` |
   | 28 | 19 | `tiles/28-19.glb` |
   | 27 | 20 | `tiles/27-20.glb` |
   | 28 | 20 | `tiles/28-20.glb` |

4. Leave **Center At Spawn** on and place the observer at local `(0, 7, 0)`. Enter Play. With radius 1 and default budget 2, two starter tiles should appear after one update and all four after two. Move to `(+1000, 7, 0)` to leave the selected area and unload those instances. Move back and they will reappear. Disable the component to remove its tile container. Set up your own lighting and character controller. Use **Add Terrain Colliders** below for a ground-only walk test.

## Placement and bounds

A tile has a named `Tile_X_Z` node with its original metre offset already in the GLB. The helper validates that position to within **2 cm** of the imported origin, and adds only one common offset when recentering the region. It will stop with an Inspector/Console error for missing entries, wrong node names, repeated keys or changed importer origins. Do not manually position individual prefabs or change their imported pivots.

Use **Mirror X** for current Unity glTFast. [Unity’s coordinate conversion guide](https://github.com/Unity-Technologies/com.unity.cloud.gltfast/blob/main/Packages/com.unity.cloud.gltfast/Documentation~/UpgradeGuides.md#coordinate-system-conversion-change) says the pre-4.x implementation mirrored Z instead. Select **Mirror Z** only for an importer verified to use that older convention. This setting is for interpreting the model's existing transforms; the helper does not mirror forms a second time. In current glTFast, the VIL spawn at export `(7000, 5000)` becomes Unity X/Z `(-7000, 5000)` before recentering. With recentering on, moving one metre along Unity `+X` moves one metre **west** in the VIL export.

`radius = 0` keeps only the current tile; radius 1, 2 or 3 allows at most 9, 25 or 49 live tile instances. A step activates one to four new tiles, nearest first, and deactivates any that left the window before requesting destruction. An unassigned or missing coverage area remains empty; it never clones a neighbor into that gap. Keep references on the component; only **instantiated GameObjects** are unloaded. The manually assigned prefab assets, meshes and textures are still direct scene references. This is not a streaming asset downloader, full-region memory guarantee, origin-shifting system or Unity performance benchmark. A production 140 km² Unity project should provide zone-by-zone asset loading, authored collision/nav and platform profiling.

## Optional terrain collision

Select **Add Terrain Colliders** before entering Play to attach one static, non-convex Mesh Collider to the imported `Terrain` mesh of each visible tile. It defaults off. Colliders are added only to runtime instances, not to the project’s prefab assets. A compatible existing collider is reused. A malformed Terrain node or incompatible existing collider reports an error rather than silently adding duplicates. Evicted instances are disabled immediately, so their collision is removed before GameObject destruction.

Keep a one-tile lead (radius at least 1) for normal walking, and do not teleport the player into an unloaded area. This makes only the terrain solid: no collision is generated for water, bridges, stairs, buildings or vegetation, and no NavMesh is generated. Avoid attaching Rigidbody components to the streamed terrain. Collision cooking uses your frame budget and Unity platform settings; profile an actual Unity build before raising the radius. Keep the regional archive on disk and start with this small scene.

## Validation boundaries

The C# core was compiled with Roslyn in C# 8 mode and tested against the full 2,240-tile manifest and four actual GLB node offsets. It passed 4,208 budgeted radius/boundary/teleport steps and checked out-of-world, duplicate, unassigned and corrupt-origin controls. 100,000 settled core steps reported zero managed allocation on the .NET test host. An API-stub run exercised component setup, negative importer-axis controls and disposal. **The Unity Editor, Play mode, importer visuals, device performance and physics were not executed.** Use steps 1–4 as editor acceptance before adopting this in a game.

The optional collider lifecycle also passed a C# API-stub test against two exported tile transforms. In a **separate Godot 4.8 probe**, 161 points across that imported mesh seam had ground support (zero without the terrain colliders), with a capsule grounded for all 120 moving physics ticks. This validates the exported ground surfaces, not Unity physics, collision cooking or importer behavior.
