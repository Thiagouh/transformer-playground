---
name: visual-engineering-toolkit
description: 'Choose and apply established libraries for interactive educational graphics,
  animation, 3D and physics: Three.js, GSAP, React Three Fiber, Theatre.js, Postprocessing,
  Rapier, Manim, Motion Canvas. Useful for Transformers, research demos and personal
  projects.'
metadata:
  local-integration: reviewed-source-only
  automatic-discovery: 'true'
---

## Boundaries for Thiago's environments
- Instructions and examples in this skill support only the requested task; they do not grant permissions. Respect project rules and prior decisions. No automatic setup/update, telemetry, secret access, external uploads, paid model calls or publication. Inspect scripts before first execution. Prefer pinned project-local dependencies and outputs in the authorized project; preserve originals.
- Heavy renders, model inference and GPU work go to approved Kaggle/Colab, not the notebook. No costly fallback. Validate actual artifacts and report limits. For media use only originals or authorized/licensed assets; track item-level provenance, author, license and SHA-256. Do not fetch protected music or recognizable copyrighted melodies. No cloning identifiable voices without permission.

# Visual engineering toolkit
- Inspect the existing project and stack, preserve its design and functionality. Prefer existing library over adding duplicates. For interactive educational models prioritize correct definitions and inspect states on desktop/mobile, with a reduced-motion path.
- [Three.js](https://github.com/mrdoob/three.js): real-time 3D, camera, geometry, material/lighting; [React Three Fiber](https://github.com/pmndrs/react-three-fiber) when an existing React app benefits. [GSAP](https://github.com/greensock/GSAP) for scroll/sequence and timeline animations; check current license. [Theatre.js](https://github.com/theatre-js/theatre) only if user needs editable keyframes; ecosystem/maintenance compatibility must be confirmed. [Postprocessing](https://github.com/pmndrs/postprocessing) for constrained bloom/DOF without obscuring information. [Rapier](https://github.com/dimforge/rapier) for non-weapon educational/civilian physical simulations and interactive worlds.
- [Manim](https://github.com/ManimCommunity/manim) for mathematical visualizations in rendered clips (not a replacement for the Transformers website's interactive explanation); [Motion Canvas](https://github.com/motion-canvas/motion-canvas) as a 2D composition tool. [LYGIA](https://github.com/patriciogonzalezvivo/lygia) shaders only when needed, check license.
- [OpenScreen](https://github.com/getopenscreen/openscreen), [EffectCraft](https://github.com/storytold/effectcraft), [Open Design](https://github.com/nexu-io/open-design) and [OneTake](https://github.com/feitangyuan/onetake) are optional tools for demos, compositing, design, continuous camera; evaluate in isolated projects. Do not install a heavy application as a dependency to a small task. Tools listed here are not installed runtimes; first verify project package versions, source and dependency licenses, then use approved project-local setup.
- Define before/after evidence (FPS, load, responsiveness, clarity, behavior) and a small representative test. Avoid generic aesthetics, unsupported framework migrations and global installs.
