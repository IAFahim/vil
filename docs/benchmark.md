# Terrain streaming benchmark

Run from the repository root with Node.js:

```sh
node --expose-gc tools/bench-terrain.mjs
node --expose-gc tools/bench-terrain.mjs --runs 5 --json > terrain-bench.json
node --expose-gc tools/bench-terrain.mjs --runs 1 --all
node tools/bench-terrain.mjs --controls-only
node tools/bench-terrain.mjs --trace > terrain-trace.json
```

Each repeat starts a separate process. Module import is reported separately from first tile and first resident window. At the default setting, each requested tile uses the public placement lookup and 31 × 31 elevation/class samples, the same grid dimensions as the browser’s initial terrain mesh. A tile window settles completely before the next position: these timings cover **CPU data preparation**, not the viewer scheduler, draw, GLB decode, texture upload, terrain normals, input lag or frames per second. World data and CPU models get first touch; disk pages need not be cold. The warm test makes two unmeasured warm-up rebuilds, then recomputes the same arrays with the feature cache warm; it is not a no-op or just a cache-hit lookup. The next cases share that trial’s feature cache and are not cold-start figures.

| Candidate | What it stresses |
| --- | --- |
| Cold and warm bazaar, one resident window each | App startup vs rebuilding the exact same 25 payloads |
| Market loop | Short turns and repeated crossings around spawn/ghat |
| Western floodplain | Lateral motion around wide water and embankments |
| Eastern fields | Diagonal traversal through fields, settlements and a river |
| Atlas hops | Large jumps near opposing boundaries, then back to the starting district |
| `--all` | Serpentine over every tile centre: 140 km² of authored data, with the same active window |

Only loaded data is timed, not skipped visits. A route's first or largest window can dominate its p95: the report includes exact steps, unchanged steps, chunk rebuilds, eviction count and distinct chunk keys. For each timing column, JSON lists the per-run values and shows their median; a reported p95 is the median of the per-run p95s, not a pooled percentile. `peakTerrainBytes` counts just the elevation/class arrays in the active window. Observed process RSS also includes the VM, garbage not collected yet, input data and the placement cache; neither number measures browser/GPU or Unity memory. For scale sweeps use `--radius 1|2|3` and `--segments 8..96`; different settings are not a speed comparison. Grid settings and hardware/version are included in JSON (the optional Linux CPU quota is recorded when exposed).

A route fails if any requested tile is missing, excess tiles remain resident, sample counts are wrong, cached and fresh output differ, shared tile edges diverge, expected terrain classes or settlements are absent, or the full sweep misses any tile. The runner exercises six intentionally broken controls: missing tile, stale tile, 25 cm visible seam, empty settlement, missing water and flat terrain. It does not use a hardware-dependent wall-time pass threshold.

## Recorded sample

Linux x64 on an AMD EPYC 7763 worker, Node 24.24.0, 30 segments / 250 m, radius 2, with explicit GC between cases. World source fingerprints: `ccd1bc959d3f` (with the landing kiosk), `2ff53dd5e5a3` (network). The first six rows are medians of five isolated trials. The full sweep is one additional trial; it is not included in those medians.

| Case | Distinct tiles | Rebuilds | First window | Tile p95 | Window p95 | Total measured prep |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Cold spawn | 25 | 25 | 91.32 ms | 8.43 ms | 91.32 ms | 91.32 ms |
| Warm spawn rebuild | 25 | 25 | 24.97 ms | 1.57 ms | 24.97 ms | 24.97 ms |
| Market loop | 35 | 44 | 36.72 ms | 2.19 ms | 36.72 ms | 62.36 ms |
| Western floodplain | 112 | 115 | 51.92 ms | 2.88 ms | 51.92 ms | 214.26 ms |
| Eastern fields | 140 | 145 | 53.16 ms | 3.17 ms | 24.75 ms | 257.22 ms |
| Atlas hops | 105 | 130 | 50.33 ms | 3.82 ms | 60.80 ms | 258.14 ms |
| Full raster | 2,240 | 10,402 | 12.55 ms | 2.47 ms | 10.18 ms | 14.09 s |

Median cold module import was 60.25 ms; first tile was 15.33 ms cold and 1.44 ms on the warm rebuild. The full raster performed 9,996,322 elevation/class samples and 10,393 evictions. The maximum resident terrain footprint was 25 tiles (120,125 array bytes). Process RSS reached about 235 MiB on that run; live V8 heap after explicit GC was 13.76 MiB before the route suite, 14.51 MiB after it. This is one sweep, not a memory-leak proof or a memory budget for a game engine.

On the sealed pre-kiosk world (`76ff0162f257`), the same five-repeat default test measured 96.64 ms cold and 36.08 ms warm per starting window. Separate three-repeat load sweeps measured 36.77/4.82 ms cold/warm with radius 1 and 14 segments, and 149.29/94.90 ms with radius 3 and 46 segments. These are load-sensitivity checks, not improvements; the successive kiosk test measures different runs on shared hardware. No timing from this table is directly comparable to a camera frame, and even the CPU-only first-window cost argues for staging work rather than creating every tile in a single frame.

## How to compare with BaroviAstra

[BaroviAstra’s architecture notes](https://github.com/LazyLuigi/BaroviAstra/blob/main/docs/ARCHITECTURE.md) describe nested terrain grids and deterministic foliage tiles, with simplified forms farther from the camera. Its [performance report](https://github.com/LazyLuigi/BaroviAstra/blob/main/docs/PERFORMANCE.md) mixes several editions and measurement modes, including offline software captures and Apple M1 Max recording. Its [WebGL/WebGPU comparison](https://github.com/LazyLuigi/BaroviAstra/blob/main/docs/WEBGPU.md) separates a fixed-pose matched workload from a full-pipeline check. None of those runs is equivalent to this Node benchmark.

### Proposed paired runs (not yet measured)

1. **Pin the environment.** Run both exact Git revisions serially on the same physical device, browser build, WebGL 2 hardware adapter/driver and power mode. Use local HTTP for both. Fix DPR at 1, a 1,920 × 1,080 backbuffer, FOV, MSAA and quality. Disable dynamic resolution and automatic quality. Record adapter identity and renderer backend; reject software fallback for hardware results. A deliberately labeled paired software run may be useful separately. Record both fresh browser sessions and warmed sessions, without calling OS caches cold unless they were actually cleared.
2. **Match motion in metres and time.** Replay the same relative X/Z offsets, distance/time, yaws, FOV and look direction from equivalent origin types in both applications, rather than comparing their default routes. The trace command supplies the market and countryside offsets; translate, do not scale, for the paired case. Sample both at a fixed 60 Hz and use the same height *above terrain* for a given full-scene case. For the common fixture, give each renderer identical full camera matrices; differences in underlying terrain heights make otherwise matched full-world runs a product comparison. For example, run an 80 m-height, 30 m/s survey on the countryside paths and a slower clear route at the same clearance over both market scenes; reject a route with blocking terrain/buildings rather than silently changing its speed or view. Atlas tests use identically spaced seeks in paired interior sectors. The default corner hops and the whole 14 × 10 km raster are VIL-only coverage stressors, not candidates for comparing speed. Verify the actual camera trace and positive motion, not just screenshots of the starting pose.
3. **Match the load or label it unmatched.** In a controlled rendering fixture use identical active square metres, sample spacing, instances, submitted triangles, texture bytes and shadows/LOD settings. Compare a common opaque terrain/building/foliage workload first; do not match the projects by number of internal chunks, because their chunk and LOD schemes differ. An additional change-only stressor is a 32 × 32 grid of 1,024 visible equal assets, with separately timed forced full LOD and automatic LOD. Count visible objects and checkpoint camera positions to reject blank frames, missing assets, scenery outside the frustum and lower resolution masquerading as speed. Then benchmark complete scenes separately with their normal geometry and features. Label that as a product workload comparison, not equal work or visual parity; report the visible footprint, LOD distribution, material/shadow/post-process settings and real renderer stats alongside the times.
4. **Measure events as well as averages.** At equal warm-up and run lengths, collect cold time to the first *complete* rendered view; time until the requested area settles after a teleport; per-stage CPU p50/p95/p99, present intervals and dropped frames; bounded active area, chunk rebuild count, JS heap after unloading, GPU allocation estimates, draw calls and triangles (state whether auxiliary passes count). Use alternating AB/BA order over at least five paired runs, with screenshots at identical camera stops for workload sanity. Use asynchronous disjoint timer queries where supported, label unsupported GPU timings, and time image readback/encoding separately from interactive rendering.

No same-hardware BaroviAstra application run, hardware GPU or Unity runtime streaming measurements were performed here. The Node test describes the data producer; it cannot certify the viewer's FPS or on-device performance.
