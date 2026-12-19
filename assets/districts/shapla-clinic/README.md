# Shapla Community Clinic

Shapla is a fictional, walkable clinic courtyard on the northwest bazaar-spine. Open **M → Shapla clinic** to start on the existing road. The center trail leads to the steps. Go left on the road to take the separate shallow ramp. Both reach the same raised courtyard. The two verandahs lead to four open rooms. The planted drain and water tank sit behind the low side wall, off the visitor route.

- Site origin: (6882.620117, 3.182, 4792.293606) m in the synthetic world; owner tile **27,19**. Road and terrain are unchanged. Two small dirt ribbons follow the existing rendered terrain.
- The brick courtyard is roughly 27 m wide. The ramp is 2.65 m wide and about 10.25 m long; the modeled tread plane rises about 0.47 m. Parts of the shallow toe are under the existing grade, so the dirt spur reaches the exposed ramp surface. The three visible risers have a 0.16 m nominal rise before accounting for the existing ground at the bottom.
- The brick screens have real openings; the slab, ramp, thresholds, roof, verandah posts, fittings, gutter and cistern are geometry. The preopened door leaves are static in this demonstration.
- The metre-scale [GLB](shapla-clinic.glb) is included by the ordinary tile exporter. The asset is not a surveyed site, clinical fit-out, building-code assessment, or flood-protection certification.

## Design references

[Friendship NGO's description of its southwest-delta hospital](https://friendship.ngo/transformative-innovative-visionary/) anchors the modest regional brick architecture. [The architect-supplied Friendship Hospital project account](https://www.archdaily.com/926305/friendship-hospital-satkhira-kashef-chowdhury-urbana) describes courtyard shade, ventilation, and rainwater collection. [The Aga Khan Trust's Friendship Centre documentary](https://the.akdn/tg/en/how-we-work/our-agencies/aga-khan-trust-culture/akaa/friendship-centre) grounds the use of local brick and social gathering courts in another rural Bangladeshi context. Shapla uses none of their plans, photos, meshes, or site geometry. Its generated visual guide informed palette and material details; exact proportions, layout and playable geometry were authored separately.

## Rebuild and inspect

```sh
python assets/tools/make_atlas.py build/shapla-atlas
blender -b -t 2 -P assets/districts/shapla-clinic/build.py -- build/shapla-atlas build/shapla-model
node --test tests/shapla-clinic.test.mjs tests/export.test.mjs
node tools/export-world.mjs --out build/shapla-tiles --rect 27,19,2,2
node tools/verify-world.mjs build/shapla-tiles
```
