# School and working canal market

This update keeps the paired school/market models and portable placements unchanged. It adds small, original context to the existing two districts, not another set of buildings across the wider world.

- **Riverside Learning Court:** Six measured broadleaf/palm anchors frame the pavilion, the yard and the approach from the road. A timber waiting bench and a simple rack with two modeled bicycles sit beyond the west courtyard. The existing lane, ramp and all three classrooms stay clear.
- **Kadamtala Canal Haat:** Six analogous anchors keep the vendor entrances open. The east side has a small open tea-and-weighing shelter connected to the existing street path. From the west end, pass a handcart, sacks and crates, then follow the dirt lane to nine timber steps and a short rail-protected loading deck. A locally modeled dingi floats beside the dock with real planks, benches, a pole and cargo. It is scenery, not a controllable vessel.

The approach height follows the same triangulated rendered bank instead of the analytical height that can depart from the coarsely tessellated bank under the walkway. The stairs are 0.47 m deep, 1.72 m wide; from the first timber tread to the deck the drop is 0.99 m. The last deck planks are at y=.96 m, 0.36 m above the procedural canal. The deck cannot be used to cross the canal: stepping beyond it remains blocked by rails or water.

## Reuse and checks

The new paint, shapes, sizes and locations are generated from project-local recipes. No texture downloads, scene lights, renderer passes, or edits to the original school/market GLBs. Browser art reuses each touched tile's existing box, pole and foliage batches. The offline GLBs contain the same dressing shapes and measured dirt paths, plus the standard portable tree silhouettes. Blender/Unity can still replace the dressing or add their own interactions. Web travel/water checks are not bundled physics components.

```sh
node --test tests/district-context.test.mjs tests/districts.test.mjs tests/export.test.mjs
node tools/export-world.mjs --out build/context --tile 27,7 --tile 27,8 --tile 33,30
node tools/verify-world.mjs build/context
blender -b -t 1 --factory-startup --disable-autoexec --python-exit-code 2 -P tests/blender-context.py -- build/context
```

The test fixture fingerprints the affected pre-context placement sets and the previously sealed district models. The same source tests validate coverage without a second checkout. The selected grove rings preserve at least 1.748 m to public-road edges and 10.868 m to the modeled water edge, before the labeled deck begins. This is original fictional terrain, not a surveyed riverbank, accessibility certification or Unity device-performance measurement.

## Actual browser comparisons

Before is on the left, after is on the right. This is the rendered scene, not concept art.

- [School approach](previews/context-school-ramp.webp)
- [Road to the canal market](previews/context-working-shore.webp)
- [Timber landing and moored dingi](previews/context-shore-landing.webp)
- [Weighing shelter](previews/context-weighing-shed.webp)

In Chromium 143, the normal walk controls traversed all nine timber treads to the landing at 0.96 m and climbed back. Startup still requested the same eight base assets, with neither district GLB prefetched. Three matched comparison views used the same draw counts; the close dock and weigh-shed views added one and two calls respectively. [Raw measurements](qa/district-context-browser.json). Software timing was mixed and does not establish a frame-rate change.
