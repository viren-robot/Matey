---
description: Summarize the current git repository (branch, working tree, recent commits)
argument-hint: [optional focus, e.g. "changes" or "log"]
allowed-tools: Bash(git status:*), Bash(git log:*), Bash(git branch:*), Bash(git rev-parse:*)
---

Summarize the git repository in the current working directory.

Branch and working tree:
!`git status --short --branch 2>&1`

Recent commits:
!`git log --oneline -n 5 2>&1`

Using only the output above, reply briefly with:
1. The current branch name.
2. How many files are staged, modified, and untracked.
3. The subject of the most recent commit, or a note that the repository has no commits yet.
4. If it is not a git repository, say so and stop.

If the user passed a focus ($ARGUMENTS), give that part more weight. Keep the reply short.
