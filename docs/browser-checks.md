# Walking the bazaar

The first-person view starts at the bazaar junction. **G** jumps to the canal approach; **B** places you at the side of the lane looking toward the tea kiosk, steps and water. **H** returns to the bazaar. These are viewpoints inside the same model, not image backgrounds. In the atlas (**M**), clicking the map travels instantly; **F** switches between ground walking and elevated survey. Click **Enter walk** for mouse look, or drag without pointer lock.

**Balanced** is the default. It uses nearby authored foliage, cheaper distant plant meshes, and no mirror pass. **Q** switches to **High** for a larger full-detail planting window and local planar reflections of the streamed scene. **L** cycles late morning, golden hour, and overcast. Physical GPU frame rates, Unity Play Mode, WebXR and mobile performance have not been verified. The visible road, water, textured kiosk and trees are genuinely rendered; the art is still stylized and does not match photographic reference quality.

## Verification

Serve the repository over HTTP. The view has no runtime network dependency. To replay the automated browser test with an existing Playwright and Chromium installation:

```sh
PLAYWRIGHT_PATH=/path/to/playwright CHROME_BIN=/path/to/chrome \
  VIL_SCREEN_DIR=./captures VIL_STAIR_ROUTE=1 node tests/viewer-smoke.mjs
```

The route uses the actual UI: capture the pointer, move with W, unlock through the atlas, switch to overview, travel several kilometres, return home, open the canal approach, and use Q on the bank. The stair check holds Shift+W, checks individual support elevations and verifies stopping before open water. It detects missing local resources, browser errors and unexpected external requests. It does not treat a successful screenshot as proof of playability.

For performance comparisons, supply two exact local checkouts to `tests/viewer-compare.mjs`. The test opens four independent Chromium processes in baseline/candidate/candidate/baseline order. It sets 1× DPR, antialiasing, the same 1000×650 viewport and home camera, waits for the 25 nearby chunks plus eight frames, then samples requestAnimationFrame intervals. OS caches and other users of the host are uncontrolled. These are displayed-frame intervals on the named renderer, not GPU fence times or a comparison against a different engine.

## Real browser result

An isolated viewer page on local HTTP, Chromium **143.0.7499.0**, ANGLE Vulkan/SwiftShader, opened at 1000×650, DPR 1. In one functional run its first real frame took **1.608 s** and its 25-chunk window was ready after **5.862 s**. The Balanced home camera reported **79 draw calls, 199,751 submitted triangles**, and **nine** modeled hero instances from the three building/landing kits. These are camera-dependent counters, not total world mesh sizes. This is a shared software renderer, not a gaming-PC frame-rate claim.

The route moved with W, traveled **6.167 km** via the atlas, evicted **35** chunks during the run, returned home, and toggled **Balanced → High → Balanced** at the waterfront. The consecutive support elevations recorded directly under the walking avatar were **2140, 1975, 1810, 1645, 1480, 1315, 1150, 985, 820, 655 mm**, confirming the landing and all nine steps. On the last dry tread, at local **(7028.38, 5001.00) m**, holding the forward key produced **0 m further drift**. There were **zero** samples on unsupported open water, **zero** console errors and **zero** non-local resource requests. The eye-height descent was **2.37 m** including the bank approach. The dedicated counter regression also checks two real tea stalls and their unobstructed door aisles.

### Fixed-camera cost of this art pass

A four-process ABBA run compared the first public foundation (commit `522430a`) with the Balanced bazaar, on the **same 1000×650 SwiftShader setup**. Sixteen intervals per process after streaming and warmup; 32 intervals per variant. Baseline process medians: **300.1 / 266.8 ms**. Balanced medians: **383.3 / 399.9 ms**. Across the two processes per variant, baseline **p50 283.3 ms / p95 533.3 ms**; Balanced **399.9 / 816.6 ms**. Baseline **66 draws / 142,904 triangles**; Balanced **79 / 199,751**. Balanced therefore cost **41% more at the median and 53% more at p95** in this software test. A heavier earlier candidate submitted **403,128** visible triangles at this camera. This pass bought detail; it did not improve frame rate over the original. CPU contention, rasterization on software and the small sample size limit extrapolation. No smooth hardware FPS claim is made.

[Machine-readable browser route](qa/browser-route.json) · [All frame samples and comparable camera records](qa/browser-abba.json).

With WebGL explicitly disabled in Chromium at a 390×844 viewport, the viewer exposed its text explanation as a visible ARIA alert and did not declare the 3D scene ready. This is a failure-path check, not mobile WebGL performance verification.

## Riverside school and canal haat

Two optional Atlas destinations are real separately authored local GLB buildings. Each streams only when approached or chosen in the Atlas. At 760 × 480 in a fresh Chromium 143 SwiftShader context, neither model was fetched at the bazaar. Clicking each named destination fetched one file, hid the Atlas, and set the player down outside. Ordinary canvas mouse-look and W/Shift, not position injection, then reached:

- Riverside school: all four central treads at 150, 300, 450 and 600 mm above the site, through the verandah and into the furnished center classroom.
- Canal haat: road-side ramp toe, midpoint, 480 mm landing and trading aisle; then through the aisle and down the relocated east canal stairs at 480, 360, 240 and 120 mm to grade. The fixed camera looking down the spine makes the vendor counters visible. Leaving the school hid its model. No browser console or page errors were recorded.

[Raw route and local coordinates](qa/district-browser.json) · [School approach](previews/riverside-school.webp) · [Inside the classroom](previews/classroom-door.webp) · [Market approach](previews/canal-market.webp) · [Trading aisle](previews/market-interior.webp) · [Across the market floor](previews/market-floor.webp). Reproduce with `node tests/viewer-district-smoke.mjs` (same Playwright prerequisites as above). These two route checks are not a claim about every doorway or mobile performance.

The alternate school entrance was checked separately against its final access-strip endpoint: the player followed the dirt entry to the eastern ramp, climbed its sloped surface to the raised school gallery, and stood on the 604 mm top landing. This route used only the same mouse and keyboard controls. [Exact final-ramp route](qa/district-school-ramp.json) · [Landing view](previews/school-ramp-landing.webp). Reproduce it with `VIL_SCHOOL_RAMP_ONLY=1 node tests/viewer-district-smoke.mjs`.
