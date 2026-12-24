# Matey

Claude Code plugins, published from this repository as a marketplace.

| Plugin | What it does |
| --- | --- |
| [`matey`](#matey-plugin) | `/matey` command: summarizes the current git repository. |
| [`motion3d`](plugins/motion3d/README.md) | Claude-only 3D video studio: Three.js scenes with shaders, UVs, lights, camera, layout and sculpting, plus titles, transitions, neural voiceover, and MP4 export. |

## Install

From inside Claude Code, add the marketplace once and then install either plugin:

```
/plugin marketplace add viren-robot/Matey
/plugin install matey@matey
/plugin install motion3d@matey
```

To try a plugin from a local checkout without installing it:

```bash
claude --plugin-dir /path/to/Matey                 # matey
claude --plugin-dir /path/to/Matey/plugins/motion3d  # motion3d
```

## matey plugin

```
/matey
/matey changes
/matey log
```

The optional argument is passed to the command as a focus hint.

Source: `commands/matey.md`, manifest in `.claude-plugin/plugin.json`.

## motion3d plugin

Scenes, a timeline, and narration are written as code and rendered to MP4 in headless Chromium. Full documentation, requirements, and examples are in [`plugins/motion3d/README.md`](plugins/motion3d/README.md).

```bash
cd plugins/motion3d
npm install
node tools/make.mjs examples/trailer/spec.json
```

## Repository layout

| Path | Purpose |
| --- | --- |
| `.claude-plugin/marketplace.json` | Lists both plugins for `/plugin marketplace add`. |
| `.claude-plugin/plugin.json`, `commands/` | The `matey` plugin at the repository root. |
| `plugins/motion3d/` | The `motion3d` plugin. |
| `LICENSE` | MIT license, covering the whole repository. |

## Adding to a plugin

- New slash command: add `commands/<name>.md` with a `description` frontmatter field.
- New skill: add `skills/<name>/SKILL.md` with `name` and `description` frontmatter.
- New hook: add `hooks/hooks.json`.

Bump `version` in the plugin's `plugin.json` and in `.claude-plugin/marketplace.json` when you release a change.

## License

MIT. See [LICENSE](LICENSE).
