# Kashbank River Court

**In the browser:** Press **M** and select **Kashbank hamlet**. This places you on West Levee, facing the site, not inside a building. Follow the graded dirt path west into the court. Open doors lead to the lime-washed house, the blue tin house, and the net-mender's house. The open-sided work shelter and the four steps to the dry river path are also walkable. The path ends on the bank, not in the river.

This is an original, char-inspired hamlet on VIL's fictional terrain. It contains furnished spaces, not simulated people, and does not model a real flood. The water scenario in the asset notes is illustrative.

## Asset and level export

- [Editable Blender](../assets/districts/char-hamlet/kashbank-river-court.blend)
- [Textured GLB](../assets/districts/char-hamlet/kashbank-river-court.glb)
- [Asset, numeric placement, and design sources](../assets/districts/char-hamlet/README.md)

Kashbank's native model already contains its two approaches, courtyard, steps, and floors. Its owner is tile **7,25**, world origin **(1868.797, 2.724, 6282)** metres and yaw **+90°**. The tile exporter packs the same native asset, not a proxy or a duplicate generated footpath. For an export with adjacent terrain and shoreline:

```sh
node tools/export-world.mjs --out ./build/kashbank --rect 6,24,3,3
node tools/verify-world.mjs ./build/kashbank
```

The browser's floor and collider rules use the [navigation contract](../assets/districts/char-hamlet/navigation.mjs) and [pinned layout](../assets/districts/char-hamlet/design/layout-site.json). These are not imported as a Unity player controller or physics setup. Unity Editor and device performance are unverified; earlier full-region archives are unchanged.

## Loading and detail

The default bazaar does not fetch the Kashbank mesh, layout, loader or navigation module. Its small Atlas entry remains available even if the model is unavailable. Within 136 m, the viewer requests the pinned model and layout; no authored floors or colliders take effect until successful loading and visibility. A failed load leaves the existing levee and terrain playable. Choosing the Atlas entry again retries. If a delayed model catches a walker already under the raised court or inside a would-be wall, loading can finish without activating the model or collision. Returning to the levee gives it a safe pose to appear.

The distant version hides only three indoor furnishing groups: **34,456 → 32,260 triangles in the model**, independent of view culling. At 76 m the full furnishings return, and they are retained until beyond 90 m. The shell, silhouettes, shade structures, routes and colliders are unchanged. Visibility and eviction are separate: the model shows within 148 m (stays visible until 178 m), with the mesh, material, texture and navigation resources released beyond 208 m. Changes invalidate shadows and High water reflections.

## Verified routes

The [browser recording sheet](qa/kashbank-browser.json) uses actual Atlas selection, keyboard walking, pointer look and the in-app Survey mode, with no test teleports. It includes the [levee entrance](previews/kashbank-west-levee.webp), [shared court](previews/kashbank-court.webp), [lime room](previews/kashbank-lime-house.webp), [blue room](previews/kashbank-blue-house.webp), [net-mender's room](previews/kashbank-net-house.webp), [work shed](previews/kashbank-work-shed.webp) and [dry river approach](previews/kashbank-dry-river-track.webp). The walker reached all three interior floors and every river tread; the shed bench blocked movement. The checked fallback kept the ordinary ground after a 404 and during a late arrival under the court. Returning to West Levee activated the ready asset without a new model fetch.

At the unchanged road camera, the High mirror refreshed once when the model became visible and then reused its capture. The default scene used the same 77 draws and 198,355 submitted triangles before and after, with one small new Atlas metadata module and zero Kashbank model, layout, or navigation requests. At 520 × 340 the strictest live-clock comparison differed at five pixels by one 8-bit channel level. These browser results use software WebGL, not an FPS or device benchmark.

The [750 m × 750 m import check](qa/kashbank-export.json) verified all nine files and 12 adjoining terrain seams. The native Kashbank geometry appeared once in its owning tile. Blender 4.3.2 imported the exported selection with all textures packed.
