# Chayer dokan · tea-counter close dressing

A near-field layer for the existing tea stall. It adds actual interleaved split-cane strips, pegged weathered vertical boards, a sixteen-fruit hanging bunch, spun-steel kettle with a hollow spout, vented charcoal burner, and twelve thin-walled tea tumblers on a stepped rack. One holds milk tea. The default stall, roof and traversable right-side aisle remain the same.

![Matched actual Blender renders of the first and refined near-field dressing](preview.webp)

[Look closer](closer.webp) · [Game layer](tea-counter-detail.glb) · [Editable Blender source](tea-counter-detail.blend) · [Placement and checks](manifest.json)

## Place it without changing the base

This optional 686 KiB layer uses the **same world transform** as `assets/models/tea-stall.glb` (metres; +Y up; +Z street-facing). Mount the close layer only after its GLB has loaded. Hide the named `Tea stall | kettle, stove, tea glasses and tins` node in the original while the layer is visible. Some importers sanitize object names; GLTFLoader retains the raw glTF node name in `object.userData.name`. Restore the original node on unloading or moving away. Leave the roof, aisle collision, shelf/bench geometry and atlas unchanged.

Sample enter/exit distances of 10/14 m avoid unnecessary load and constant switching; profile on target hardware before enabling routinely. Cast shadows from the opaque dressing only, not from the glass. The glass is shaded alpha-blend with real open rims and geometry, not a transmission pass or a device-specific shader.

The asset has **4,849 opaque + 1,560 glass triangles**, two primitives and two materials. Replacing the original detail changes this one stall from 6,964 to 10,829 triangles when nearby; unloading returns it to 6,964. The optional layer is not wired into the default walkthrough. An opt-in private viewer prototype is checked separately. The seven role-named Blender assemblies are independently editable, with originals of the local material maps packed. There are no external runtime assets.

## Rebuild and verify

```sh
python3 assets/tea-counter/tools/paint_surfaces.py build/counter-maps
blender -b --python-exit-code 2 --disable-autoexec -P assets/tea-counter/tools/build_counter.py -- build/counter-maps assets/tea-counter
blender -b --python-exit-code 2 --disable-autoexec -P assets/tea-counter/tools/check_counter.py -- assets/models/tea-stall.glb assets/tea-counter
node assets/tea-counter/tools/smoke_engine.mjs .
blender -b --python-exit-code 2 --disable-autoexec -P assets/tea-counter/tools/render_counter.py -- assets/models/tea-stall.glb assets/tea-counter/tea-counter-detail.glb build/counter-renders
python3 assets/tea-counter/tools/contact_sheet.py build/counter-renders assets/tea-counter
```

Blender 4.3+, Python with NumPy and Pillow, and Playwright with local Chromium for the engine smoke test. The latter uses the vendored Three.js loader and a fresh software WebGL2 context. It checks rendered pixels, draw and triangle counts, absence of GL errors, and restoration on unload. It does not represent gameplay performance on a particular physical device.

The native and glTF files each pass 12 open-cup probes and 45 two-layer weave crossings. Baseline and detailed stalls share the same model bounds, 104 aisle/floor probes and silhouette extents in all sampled front, right and overhead rows; the right view still gains some interior detail under the roof.
