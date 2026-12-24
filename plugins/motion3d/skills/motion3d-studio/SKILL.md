---
name: motion3d-studio
description: Make complex 3D videos entirely from code. Use when the user wants a 3D video, animated scene, shader or UV work, camera move, lighting, title cards, lower thirds, voiceover, or an MP4 render. Covers the Blender-style scene API, the Canva-style titles and presets, and the Premiere-style timeline.
---

# motion3d studio

You build videos as code: a **scene** (Blender role), a **timeline** of shots with titles and transitions (Premiere role), and **overlays and presets** (Canva role). The renderer steps time frame by frame in headless Chromium, so output is deterministic. Everything runs from `plugins/motion3d`.

## Workflow

1. Clarify only what you cannot infer: length, aspect ratio (preset), voice engine, and the narration text. Otherwise pick defaults and say what you chose.
2. Create a project folder, for example `projects/<name>/`, containing:
   - `scene.mjs` for each shot (one module per shot).
   - `spec.json` for the timeline.
3. Render a draft first: `node tools/make.mjs projects/<name>/spec.json --no-audio` (use `"preset": "draft-720p"`). Extract a few frames with ffmpeg and look at them before the final render.
4. Final render: `node tools/make.mjs projects/<name>/spec.json`. Narration needs an engine (see Voiceover).
5. Report the output path and the frames you checked.

Run `npm install` in `plugins/motion3d` once. For a Chromium that is not the Playwright default, set `MOTION3D_CHROMIUM`.

## Spec (Premiere: the timeline)

```json
{
  "preset": "youtube-1080p",
  "output": "out/video.mp4",
  "shots": [
    { "scene": "scene.mjs", "duration": 5, "params": { "any": "value" } },
    { "scene": "../shared/product.mjs", "duration": 4 }
  ],
  "transition": { "type": "dip", "duration": 0.6, "color": "#000000" },
  "titles": [
    { "template": "title-card", "start": 0.3, "duration": 3, "text": "Title", "sub": "Subtitle" },
    { "template": "lower-third", "start": 1.2, "duration": 3, "text": "Name", "sub": "Role" },
    { "template": "end-card", "start": 7, "duration": 1.5, "text": "Thanks" }
  ],
  "voice": { "engine": "openai", "voice": "alloy" },
  "voiceover": [
    { "start": 0.6, "text": "Narration starts here." },
    { "start": 5.2, "engine": "file", "file": "recorded/line2.wav" }
  ]
}
```

- `shots` play back to back. Total length is the sum of their durations. A single `scene` plus `duration` also works.
- `shot.scene` can be relative to the spec folder, including `../`.
- `shot.params` is passed to the scene as `shot.params`.
- `transition`: `dip` fades to the colour at each cut. Set `duration` to 0 for hard cuts.
- Presets: `youtube-1080p`, `youtube-4k`, `shorts-9x16`, `square`, `draft-720p`. Explicit `width`, `height`, and `fps` override them.
- Timing is in seconds. Times in `titles` and `voiceover` are on the global timeline, not per shot.

## Scene (Blender: the 3D world)

Each scene exports a default setup function. Setup runs once. It returns `update(t)` for the shot's local time `t` in `[0, duration]`, and optionally `render(t)`.

```js
export default async function setup({ THREE, H, shot, renderer, width, height }) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
  const key = H.standardRig(THREE, scene, { key: [5, 8, 4] }); // hemi fill + shadow key light

  const cam = H.cameraPath(THREE, [                              // camera keyframes
    { t: 0, pos: [0, 2, 8], look: [0, 1, 0], fov: 45 },
    { t: shot.duration, pos: [4, 2, 4], look: [0, 1, 0], fov: 35 },
  ]);

  // ... meshes, materials, layout, sculpting ...

  function update(t) {
    const c = cam(t);
    camera.position.copy(c.position); camera.fov = c.fov;
    camera.updateProjectionMatrix(); camera.lookAt(c.target);
  }
  update(0);
  return { scene, camera, update };
}
```

`H` helpers (from `runtime/helpers.mjs`):

| Area | Helpers |
| --- | --- |
| Camera | `cameraPath(THREE, keys)`: Catmull-Rom position and target, eased fov. |
| Lights | `standardRig(THREE, scene, {key, keyIntensity, shadowSize})`. Add `PointLight`/`SpotLight` yourself and animate them in `update`. |
| UV / textures | `canvasTexture(THREE, (ctx,w,h) => {...}, size)`: paint a texture, then set `material.map` on a UV-mapped mesh. Use `tex.repeat.set(...)` for tiling. |
| Layout | `gridLayout(items, {cols, spacing})`, `circleLayout(items, {radius, y})`, `alongCurve(THREE, curve, n)`. |
| Materials | `presets.glossy / metal / glass / matte / stripes(THREE, opts)`. |
| Shaders | `shaderMaterial(THREE, {uniforms, vertex, fragment})`: custom GLSL. `uTime` is set for you by `setTime(mat, t)`. The varyings `vUv`, `vN`, `vP` are available in the default vertex shader. |
| Sculpting | `sculptable(THREE, geometry, {amplitude, frequency, speed, brush})` returns `{geometry, apply(t)}`. Call `apply(t)` in `update`. `brush` pushes vertices out near a point. |
| Noise | `noise3(x, y, z)`: deterministic value noise in [-1, 1]. |

Rules for scenes:

- Use only `t` and constants for animation. Never use `Date`, `Math.random`, or `requestAnimationFrame`, so that frames are reproducible. For randomness, use a seeded function.
- Build geometry in setup, and update it in `update`. Don't allocate per frame.
- Shader code is GLSL ES 1.0 style, as used by three.js `ShaderMaterial`. Write `gl_FragColor`, not `out` variables.
- For a surface to show a shader, give the mesh a geometry with UVs. Built-in primitives have them.
- Keep the camera's `aspect` equal to `width / height`.

## Overlays (Canva: titles and templates)

Titles are DOM overlays, so text is crisp and fully in the frame. Templates:

- `title-card`: centred, large heading and subtitle. Use for openings.
- `lower-third`: bottom-left name and role bar with an accent rule. Use for captions.
- `end-card`: darkened, centred. Use for closing lines.

Each title fades in and out over 0.4 seconds. To add a template, edit the CSS in `runtime/runner.html`.

## Voiceover (engines)

Choose an engine per cue or set a default in `voice`. `auto` (the default) picks the first usable engine in this order: `openai`, `elevenlabs`, `piper` (when `MOTION3D_PIPER_MODEL` is set), `espeak`, `say`.

| Engine | Needs |
| --- | --- |
| `auto` | Whichever of the engines below is available. Prints the choice. |
| `openai` | `OPENAI_API_KEY`. Optional `OPENAI_TTS_MODEL`. `voice` such as `alloy`. |
| `elevenlabs` | `ELEVENLABS_API_KEY`. `voice` is a voice id. |
| `piper` | `piper` on PATH and a `.onnx` model as `voice`. Local, offline. |
| `espeak` | `espeak-ng` on PATH. Local, robotic, no setup. |
| `say` | macOS `say`. |
| `file` | A cue with `"file"`: any WAV, MP3, or M4A you have. |

Synthesized clips are cached in `.cache/vo`. If an engine has no key or binary, `make.mjs` stops with the reason. Fall back to `file` cues or to `espeak` rather than skipping the narration silently.

For the best local voice, install Piper and set `MOTION3D_PIPER_MODEL` to a `.onnx` voice (see README). The `auto` engine then uses it ahead of espeak-ng. Mixed audio is resampled to 48 kHz stereo and loudness-normalised to -16 LUFS.

## MP4 export

`make.mjs` writes H.264 video (yuv420p, CRF 18 by default, `crf` in the spec to change it), AAC audio, and `+faststart` so the file plays while downloading. Output goes to `output` relative to the spec folder. Audio is mixed to the length of the video, and each clip starts at its cue time.

## Checks before you report done

- The draft render runs with no scene error.
- Extract frames at each shot's start, at a title, and at a cut. Confirm the content and the overlay text. Look at them, do not assume.
- The output duration matches the spec with `ffprobe`.
- If audio is present, confirm an audio stream exists.
