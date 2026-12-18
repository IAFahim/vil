# Walking the bazaar

The first-person view starts at the bazaar junction. **G** walks you to the canal approach; **B** places you at the side of the lane looking toward the tea kiosk, steps and water. **H** returns to the bazaar. These are viewpoints inside the same model, not image backgrounds. In the atlas (**M**), clicking the map travels instantly; **F** switches between ground walking and elevated survey. Click **Enter walk** for mouse look, or drag without pointer lock.

**Balanced** is the default. It uses nearby authored foliage, cheaper distant plant meshes, and no mirror pass. **Q** switches to **High** for a larger full-detail planting window and local planar reflections of the streamed scene. **L** cycles late morning, golden hour, and overcast. Physical GPU frame rates, Unity Play Mode, WebXR and mobile performance have not been verified. The visible road, water, textured kiosk and trees are genuinely rendered; the art is still stylized and does not match photographic reference quality.

## Verification

Serve the repository over HTTP. The view has no runtime network dependency. To replay the automated browser test with an existing Playwright and Chromium installation:

```sh
PLAYWRIGHT_PATH=/path/to/playwright CHROME_BIN=/path/to/chrome \
  VIL_SCREEN_DIR=./captures VIL_STAIR_ROUTE=1 node tests/viewer-smoke.mjs
```

The route uses the actual UI: capture the pointer, move with W, unlock through the atlas, switch to overview, travel several kilometres, return home, open the canal approach, and use Q on the bank. The stair check holds Shift+W, checks individual support elevations and verifies stopping before open water. It detects missing local resources, browser errors and unexpected external requests. It does not treat a successful screenshot as proof of playability.

For performance comparisons, supply two exact local checkouts to `tests/viewer-compare.mjs`. The test opens four independent Chromium processes in baseline/candidate/candidate/baseline order. It sets 1× DPR, antialiasing, the same 1000×650 viewport and home camera, waits for the 25 nearby chunks plus eight frames, then samples requestAnimationFrame intervals. OS caches and other users of the host are uncontrolled. These are displayed-frame intervals on the named renderer, not GPU fence times or a comparison against a different engine.
