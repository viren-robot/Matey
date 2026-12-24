---
description: Summarize the current git repository (branch and recent commits) by reading .git
argument-hint: "[optional focus, e.g. changes or log]"
allowed-tools: Read, Grep, Glob, LS
---

Summarize the git repository in the current working directory. Use only the read tools. Do not run commands.

1. Read `.git/HEAD`. If it contains `ref: refs/heads/<name>`, the current branch is `<name>`. Otherwise it is a detached commit.
2. Read `.git/logs/HEAD`, if it exists. Its last five lines are the most recent entries. Report the message after the tab on each line, newest first.
3. If `.git` does not exist, say the folder is not a git repository and stop.
4. If there is no `.git/logs/HEAD`, say the repository has no commits yet.

Note in the reply that this summary covers the branch and history only. It does not show staged, modified, or untracked files, because that needs a command this plugin is not allowed to run.

If the user passed a focus ($ARGUMENTS), give that part more weight. Keep the reply short.
