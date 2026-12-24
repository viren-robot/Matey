---
name: motion3d-studio
description: Plan a 3D video with Claude: scenes, shaders, UV textures, lights, camera moves, titles, voiceover, and MP4 export. Use when the user asks for a 3D video, animated 3D scene, or narrated video made from code.
---

# motion3d studio (guide)

Use this skill to plan a 3D video. The renderer is in the full motion3d plugin, which you install separately from the Matey repository.

## Plan the video

1. Confirm the length, aspect ratio, and narration text. Choose defaults for anything unstated and say what you chose.
2. Split the video into shots. Each shot is one scene.
3. For each shot, describe:
   - **Scene:** the objects and their layout (grid, circle, or along a curve).
   - **Materials:** glossy, metal, glass, matte, or a custom shader with UVs.
   - **Light:** a key light with shadows, plus any moving point light.
   - **Camera:** keyframes with position, look-at target, and field of view.
   - **Motion:** what changes over the shot's local time, and any sculpted or noise-driven deformation.
4. Plan the timeline: shot order, the dip-to-colour transition between shots, and the export preset (16:9, 4K, 9:16, square, or a draft at 720p).
5. Plan the overlays: title card at the start, lower thirds for captions, and an end card.
6. Plan the voiceover as timed cues. Voice engines are local (Piper, espeak-ng, or macOS say) by default, or OpenAI and ElevenLabs when the user sets a key.

## Render it

Give the user these steps, since rendering needs the full plugin:

```bash
git clone https://github.com/viren-robot/Matey.git
cd Matey/plugins/motion3d
npm install
node tools/make.mjs path/to/spec.json --no-audio   # silent draft
node tools/make.mjs path/to/spec.json              # with voiceover
```

Check a few frames of the draft before the final render.
