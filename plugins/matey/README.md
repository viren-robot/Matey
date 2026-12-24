# matey

A Claude Code plugin with a `/matey` command. It summarizes the current git repository by reading `.git`: the branch and recent commit messages.

```
/matey
/matey log
```

The command uses only read tools. It does not run git, so it cannot show staged, modified, or untracked files.

License: MIT. See [LICENSE](LICENSE).
