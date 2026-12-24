# motion3d

A Claude-only 3D video studio, packaged as a Claude Code plugin.

| Real tool | In motion3d |
| --- | --- |
| Blender (3D world) | Scene modules: Three.js with custom GLSL, UV textures, lights with shadows, camera keyframes, layout, and sculpting. |
| Canva (design) | Title templates (`title-card`, `lower-third`, `end-card`) and export presets (16:9, 4K, 9:16, square). |
| Premiere (edit) | A shot timeline with dip transitions, titled overlays, and a multi-track voiceover mix. |

Frames are rendered deterministically in headless Chromium and encoded with ffmpeg.

## Requirements

- Node.js 20 or later
- ffmpeg on PATH
- Chromium for Playwright. Either run `npx playwright install chromium`, or point `MOTION3D_CHROMIUM` at an existing binary.
- Voice, at least one of (Piper is the best local option): `OPENAI_API_KEY`, `ELEVENLABS_API_KEY`, `piper` with `MOTION3D_PIPER_MODEL`, `espeak-ng` (Debian/Ubuntu: `apt-get install espeak-ng`), or macOS `say`. Your own audio files also work. Without any of these, voiceover cues fail with a clear message, and silent renders still work with `--no-audio`.

## Better local voice (Piper)

`espeak-ng` sounds robotic. Piper gives natural speech offline:

```bash
pip install piper-tts
mkdir -p models && cd models
curl -sSL -O https://huggingface.co/rhasspy/piper-voices/resolve/main/en/en_US/lessac/medium/en_US-lessac-medium.onnx
curl -sSL -O https://huggingface.co/rhasspy/piper-voices/resolve/main/en/en_US/lessac/medium/en_US-lessac-medium.onnx.json
export MOTION3D_PIPER_MODEL="$PWD/en_US-lessac-medium.onnx"
```

With `MOTION3D_PIPER_MODEL` set, the `auto` engine chooses Piper ahead of espeak-ng. Models are large, so keep them outside the repo.

Audio is mixed to 48 kHz stereo, with a high-pass filter and loudness normalisation to -16 LUFS.

## Install

```bash
cd plugins/motion3d
npm install
```

As a plugin: `/plugin marketplace add viren-robot/Matey` then `/plugin install motion3d@matey`.

## Use

To set up with one prompt, paste this into Claude Code:

```
Set up the motion3d plugin from https://github.com/viren-robot/Matey. Clone the repo, go into plugins/motion3d, and run npm install. Check that Node.js 20 or later and ffmpeg are installed, and tell me if either is missing. Install the Playwright Chromium browser with npx playwright install chromium. Then render examples/trailer/spec.json with --no-audio and give me the output path. Ask me before running any command that needs administrator rights. Do not ask me for API keys or set any.
```

After installing, make a video in this order:

1. Ask Claude for the video (or run `/motion3d:make-3d-video <description>`). It writes `scene.mjs` and `spec.json` in a project folder.
2. Render a silent draft and check a few frames:

   ```bash
   node tools/make.mjs projects/<name>/spec.json --no-audio
   ```

3. Render the final video with narration:

   ```bash
   node tools/make.mjs projects/<name>/spec.json
   ```

The output MP4 is written to the `output` path in the spec.

From Claude Code, run `/motion3d:make-3d-video <description>`, or ask for a 3D video and the `motion3d-studio` skill will apply.

By hand:

```bash
node tools/make.mjs examples/trailer/spec.json            # full render with voiceover
node tools/make.mjs examples/trailer/spec.json --no-audio # silent draft
```

The `examples/` folder has two scenes and a three-shot trailer that uses titles, dip transitions, and voiceover.

## Layout

| Path | Purpose |
| --- | --- |
| `tools/make.mjs` | Renders a spec to MP4: serves the runtime, steps frames, mixes audio, and encodes. |
| `tools/voices.mjs` | Voice engine registry (`openai`, `elevenlabs`, `piper`, `espeak`, `say`, `file`). |
| `runtime/runner.html` | Timeline runner in the browser: shots, titles, dip overlay. |
| `runtime/helpers.mjs` | Scene helpers: camera path, lights, UV textures, layout, materials, shaders, sculpting. |
| `examples/` | Demo scene, product scene, and trailer spec. |
| `skills/motion3d-studio/SKILL.md` | Instructions Claude follows when it builds a video. |
| `commands/make-3d-video.md` | `/motion3d:make-3d-video`. |

## Limits

- Transitions are dips to a colour. Cross-dissolves between two live 3D scenes are not implemented yet.
- Rendering uses software WebGL (SwiftShader) when no GPU is available. That is slower than hardware; the demo takes about 30 seconds for 8 seconds of 720p video.
- No physics engine, GLTF loader, or video import yet. Add them as scene code or as `file` audio.
