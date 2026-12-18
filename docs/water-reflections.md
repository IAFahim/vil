# Quiet-water rendering

High detail still reflects the visible village, not a static sky picture. The mirror used to send that world to its 384 × 240 target every eighth frame even when the player was standing still. The renderer now holds the last reflected image only while the camera, projection, lights/shadows and detected source geometry are unchanged. The shader keeps animating the ripples at every main frame. Walking, turning the camera, changing lighting, changing streamed objects and changing the lens all refresh the image on the previous cadence. A large move refreshes immediately. Balanced detail does not use the mirror.

The checks are deliberately scoped to the village's materials. Animated or skinned models, video textures, morphs and unknown material callbacks fall back to the original live cadence. A new custom shader should be marked static only if its uniforms are covered by the scene-change counter. Other runtime animation can use `userData.dynamicReflection=true`. Disabling or disposing the mirror releases its remembered mesh and material references, so it does not retain streamed-out chunks.

## Evidence

On 124328d, four freshly started Chromium/SwiftShader runs were compared in ABBA order: the same bank, High, 760 × 480, 25 tiles, 24 measured display intervals per run. The two original runs submitted six extra reflected-world passes. Together those were 558 renderer submissions and 2,154,138 triangles. The two candidate runs submitted none after settling. Each main frame still drew 103 calls and 359,043 triangles. Four registered full-frame comparisons (still bank, mouse turn, different sunlight, another ghat location) had 0 changed pixels among 1,459,200. Only the separate image comparisons lock the wave phase; all timings use the real clock.

Pooled software-renderer display intervals: median 483.3 → 400.0 ms; p95 1,033.4 → 833.4 ms. The original second cold run was substantially slower than its first. These numbers describe a shared CPU, not a GPU, Unity player or promised device frame rate. The robust result is the removed redundant draws and the unchanged inspected images. Balanced FPS is not a claim.

The six renderer-controller controls cover still/moving cameras, shader ripple time, changed scene, optics, camera turn, edited instances, hidden props and unknown motion. The first candidate held evicted mesh references while disabled; a forced-GC negative control reproduced that and the final candidate releases the removed mesh both when High is disabled and when the mirror is disposed.

See `qa/reflect124-final.json` for native draw counts and real frame intervals, `qa/reflect124-pixels.json` for registered image comparisons and `qa/reflect-current-tea.json` for the subsequent tea-enabled integration smoke. The performance comparison deliberately stayed frozen at the named base; the current tea test exercises behavior rather than claiming new timing.
