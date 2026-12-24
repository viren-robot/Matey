# Matey

A Claude Code plugin, published from this repository as a single-plugin marketplace.

## Contents

| Path | Purpose |
| --- | --- |
| `.claude-plugin/plugin.json` | Plugin manifest (name, version, description) |
| `.claude-plugin/marketplace.json` | Marketplace entry so the repo can be installed directly |
| `commands/matey.md` | `/matey` slash command: summarizes the current git repository |

## Install

From inside Claude Code:

```
/plugin marketplace add viren-robot/Matey
/plugin install matey@matey
```

To try it from a local checkout without installing:

```bash
claude --plugin-dir /path/to/Matey
```

## Usage

```
/matey
/matey changes
/matey log
```

The optional argument is passed to the command as a focus hint.

## Adding to the plugin

- New slash command: add `commands/<name>.md` with a `description` frontmatter field.
- New skill: add `skills/<name>/SKILL.md` with `name` and `description` frontmatter.
- New hook: add `hooks/hooks.json`.

Bump `version` in both `.claude-plugin/plugin.json` and `.claude-plugin/marketplace.json` when you release a change.
