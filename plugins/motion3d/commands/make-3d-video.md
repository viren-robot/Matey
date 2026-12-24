---
description: Make a 3D video from a description: scenes, shaders, camera, lights, titles, voiceover, and an MP4 render
argument-hint: <what the video should show and say>
allowed-tools: Bash, Read, Write, Edit, Glob
---

Make a 3D video for this request: $ARGUMENTS

Follow the `motion3d-studio` skill:

1. Decide the shots, titles, and narration from the request. Pick defaults for anything unstated and say what you chose.
2. Write `projects/<short-name>/scene.mjs` for each shot and `projects/<short-name>/spec.json` for the timeline. Use the helpers for camera, lights, UVs, layout, materials, shaders, and sculpting.
3. Run a draft: `node tools/make.mjs projects/<short-name>/spec.json --no-audio` with `"preset": "draft-720p"` in the spec. Fix any scene errors.
4. Extract a few frames with ffmpeg and check them against the request.
5. Render the final video with `node tools/make.mjs projects/<short-name>/spec.json`. If the narration needs an engine key that is not set, say which key is missing and stop there, or use the `espeak` engine if it is installed.
6. Reply with the output path, the length, the frames you checked, and any choices you made.

Run from the `plugins/motion3d` directory. Run `npm install` there first if `node_modules` is missing.
