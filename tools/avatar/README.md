# Roxi avatar pipeline (build-time only)

Tools for Roxi's interchangeable 3D body (`mobile/src/roxi/avatar`). Nothing here ships in the app.

- `make-test-mannequin.py`: makes `fixtures/test-mannequin.glb`, a neutral grey test body
  (deliberately not Roxi) with a Hips/Spine/Neck/Head rig and Idle, Talk and Look clips.
  `blender -b --python make-test-mannequin.py -- fixtures/test-mannequin.glb` (Blender 4.5).
- `optimize.mjs`: makes a glTF phone-ready and checks it (`npm install`, then
  `node optimize.mjs in.glb out.glb --head Head --clips Idle,Talk,Look`). It refuses files that
  need a decoder the phone cannot run (Draco, meshopt, KTX2/Basis, WebP, AVIF: Hermes has no
  WebAssembly), quantizes geometry (KHR_mesh_quantization), and fails when the head bone or a
  clip named in the manifest is missing, or the body is over the phone budget.
- `check/`: renders two bodies (original and optimised) in headless Chromium through three.js's
  GLTFLoader and the app's own `makeSkeletalAvatar`, in four of Roxi's states, and prints the
  head and body angles. Bundle `check/entry.ts` with esbuild (alias `three` to
  `mobile/node_modules/three`), serve it next to the two `.glb` files, run `node check/shot.cjs`.

A real Roxi body (MetaHuman, Blender or Unreal) goes through `optimize.mjs`, then this check, then
gets an entry in `mobile/src/roxi/avatar/manifest.ts` as `interim`. Only the owner's approval date
makes it `definitive`, and only a definitive body can appear on the home (identity lock).
