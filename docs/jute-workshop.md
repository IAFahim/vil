# Jute repair workshop

The original workshop replaces the generic shell at the existing \`hero-jute-workshop\` placement on tile \`27,19\`, northwest of the starting market. The open-looking shaded work bay, brick plinth, corrugated roofs, patched bamboo screen, rope coils and workbench are real geometry; no part of the artwork is an ImageGen backdrop. The generated concept was used only as design direction. The working area is closed to navigation in this pass, preserving the previous collision footprint and public road. No terrain, road or placement coordinates change.

The standalone metre-scale [GLB](../assets/models/jute-workshop.glb) is also embedded in the owner tile by the normal exporter. Blender 4.3+ can regenerate the six editable mesh groups using the repository's original atlas:

\`\`\`sh
python assets/tools/make_atlas.py build/workshop-atlas
blender -b -t 2 -P assets/tools/build_jute.py -- build/workshop-atlas build/workshop-source
node tools/export-world.mjs --out build/workshop-tiles --rect 27,19,2,2
node tools/verify-world.mjs build/workshop-tiles
\`\`\`

This is original, fictional Pirojpur-inspired environment art, not a building survey.
