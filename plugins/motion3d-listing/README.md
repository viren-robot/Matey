# motion3d (listing)

This listing adds the motion3d workflow to Claude Code: a guide and a command for making 3D videos with scenes, shaders, UV textures, lights, camera moves, titles, voiceover, and MP4 export.

The listing contains only instructions. It does not include the renderer. To render videos, install the full plugin from the Matey repository:

https://github.com/viren-robot/Matey/tree/main/plugins/motion3d

## What the listing gives you

- `/motion3d:make-3d-video <description>`: a command that plans the shots, titles, and narration for a request, and explains the steps.
- A `motion3d-studio` skill that describes how scenes, the timeline, overlays, and voiceover fit together.

## Full install (to render videos)

```bash
git clone https://github.com/viren-robot/Matey.git
cd Matey/plugins/motion3d
npm install
node tools/make.mjs examples/trailer/spec.json
```

Requirements for the full plugin: Node.js 20 or later, ffmpeg, and a Chromium browser for Playwright. Voiceover uses a local engine by default, and can use OpenAI or ElevenLabs when you set your own key.

## Make a video after installing

1. Install the listing from the plugin directory. It adds `/motion3d:make-3d-video`, which plans the shots, titles, and narration.
2. Set up the renderer once yourself, using the commands in the "Full install" section above. Claude does not run these for you.
3. Ask Claude for the video. It writes a scene file and a `spec.json` for you.
4. Render a silent draft and check a few frames:

   ```bash
   node tools/make.mjs path/to/spec.json --no-audio
   ```

5. Render the final video with narration:

   ```bash
   node tools/make.mjs path/to/spec.json
   ```

For better narration, install Piper and set `MOTION3D_PIPER_MODEL` to a voice model. The full plugin's README has the commands. Cloud voices are optional and need your own key.

Examples are in `plugins/motion3d/examples` and `plugins/motion3d/projects` in the repository.

## Privacy

See [PRIVACY.md](PRIVACY.md). The listing itself does not read or send any data. The full plugin's voice options are described there.

## License

MIT. See [LICENSE](LICENSE).
