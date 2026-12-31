# GitHub synchronization procedure — RC15

Target repository: `https://github.com/worldinyj/nsc-edu-001`

Target branch: `develop/safe-choice`

Base branch: `planning-docs`

1. Use a network-connected workstation with Git, Node.js 22, npm 10.9.2, and Python 3.
2. Download the RC15 cumulative patch from the ChatGPT conversation.
3. Authenticate to GitHub using the workstation's normal Git credential manager. Never paste tokens into chat or source files.
4. Run:

```bash
bash scripts/publish-development-branch.sh \
  /absolute/path/to/SAFE_CHOICE_v1.0.0-RC15_sync.patch \
  --push
```

5. The script clones `planning-docs`, refuses to continue if `develop/safe-choice` already exists, applies the patch without force, installs dependencies and generates `package-lock.json` through npm, validates the lockfile, runs `npm audit --audit-level=high`, builds, runs Node/Python tests, commits, and pushes the new development branch.
6. If any check fails, it stops before pushing. Review the retained output and reconcile manually. Set `SAFE_CHOICE_KEEP_SYNC_DIR=1` to retain the temporary working copy for diagnosis.
7. Confirm on GitHub that only `develop/safe-choice` changed. `main` and `planning-docs` must remain untouched.

The helper does not overwrite an existing target branch and never force-pushes. It does not create cloud resources or deploy the application.
