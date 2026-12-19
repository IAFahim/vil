# Kalabari Guava Landing · পেয়ারা হাট

**M → Guava landing** opens on the northern union-road bridge, 3.86 km from the starting neighborhood. Walk west along the bridge to the existing bazaar road, south to the dirt approach, east through the shaded hall and down eleven brick steps to the timber jetty. Three narrow boats sit in the canal. The large boat has a bent cane rain hood; the other two expose their loads and rowing thwarts. The water beyond the jetty remains closed to pedestrians.

![View from the union bridge](bridge-arrival.webp)

[Street-side weigh-house](weigh-house.webp) · [Plank jetty and modeled orchard boats](jetty-and-boats.webp). These three images are real browser captures, not concept art.

[Self-contained game model](kalabari-guava-landing.glb) · [Editable Blender scene](kalabari-guava-landing.blend) · [Build the original geometry](build.py)

The fictional market takes its trade from the [Urban Development Directorate’s Pirojpur transport survey, section on Nesarabad growth centres](https://p3udpudd.gov.bd/documents/reports/7.4_Interim_Report.pdf#page=166). The fruit boats, bridge and bank express a regional practice, not a reconstruction or a survey of Bhimruli. The concept reference guided roof layering, shaded timber structure and the brick-to-water transition. The game does not texture a plane with the concept painting. Roof folds, baskets, fruit, scale, carts, leaves and all three boats are geometry. No outside photo or mesh is embedded.

The GLB has 22 named editable assemblies and 52,089 triangles, with two embedded original textures. The painted sign uses rasterized Noto Sans Bengali. Units are metres; +Y is up, +X runs from the street to the canal. Place the original scene once at world **(6908, 0, 1130)**. The western plinth is seated at an absolute height of 3.00 m; the jetty is at 1.24 m, relative to this world's 0.60 m water datum. On another map, align the water and terrain to the model rather than dropping the raw origin on an arbitrary bank. It is a static mesh; boat physics, NPC movement and Unity play testing are not part of this asset.

To rebuild the model, install Python 3, Pillow with Bengali text shaping, and Noto Sans Bengali Bold. Run the following at the repository root:

```sh
python3 assets/districts/guava-landing/build.py
blender -b --disable-autoexec --python-exit-code 2 -P assets/districts/guava-landing/editable.py -- assets/districts/guava-landing
node --test tests/guava-landing.test.mjs tests/export.test.mjs
node tools/export-world.mjs --out ./build/guava --rect 27,4,2,1
node tools/verify-world.mjs ./build/guava
```

Tile **27,4** owns the entire market and its footpath. Neighbor **28,4** does not duplicate it. An external streamer should keep the owner tile resident while the camera can see across that boundary. The supplied browser shows nearby landmarks separately from tile ownership.
