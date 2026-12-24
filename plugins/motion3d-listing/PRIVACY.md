# Privacy policy: motion3d

Last updated: 2026-12-24

motion3d is a Claude Code plugin that renders 3D videos on your own computer. This policy describes what data it handles.

## What the plugin does not collect

- The plugin has no telemetry, analytics, or crash reporting.
- The plugin's author does not receive your scenes, scripts, videos, files, or project data.
- The plugin does not create accounts and does not store data on any server operated by its author.

## What stays on your computer

- Scene code, the timeline spec, and any audio or image files you provide.
- Rendered frames and the output MP4.
- Cached voiceover audio, stored in `.cache/vo` inside your project folder.

The renderer runs a local web server bound to `127.0.0.1` while it renders. It serves only the plugin folder and your project folder, and it stops when the render finishes.

## Third-party services (only if you enable them)

By default, narration uses local engines (Piper, espeak-ng, or macOS say), and no text leaves your computer.

If you set an API key for a cloud voice engine, the plugin sends the narration text for that cue to the provider:

- **OpenAI** (`OPENAI_API_KEY`): text is sent to OpenAI's speech API. OpenAI's privacy policy and terms govern how it handles that text: https://openai.com/policies/privacy-policy
- **ElevenLabs** (`ELEVENLABS_API_KEY`): text is sent to ElevenLabs' text-to-speech API. ElevenLabs' privacy policy governs that text: https://elevenlabs.io/privacy

The plugin does not send scene code, video, or other project files to these services. Only the narration text for each voiceover cue is sent.

Model downloads (for example, the Piper voice model from Hugging Face) happen only when you run the setup commands in the README. Hugging Face's privacy policy applies to those requests: https://huggingface.co/privacy

## Your choices

- Leave the cloud voice keys unset to keep all narration local.
- Use `--no-audio` to render without any voiceover.
- Delete the `.cache` folder in a project to remove cached narration.

## Contact

Questions about this policy can be raised as an issue on the project's GitHub repository: https://github.com/viren-robot/Matey/issues

## Changes

If this policy changes, the updated version will be committed to the same file in the repository, and the date above will change.
