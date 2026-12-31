# GitHub synchronization — SAFE CHOICE RC16

Target repository: `https://github.com/worldinyj/nsc-edu-001.git`

Base branch: `planning-docs` (must be rechecked on the remote before applying)

Target branch: `develop/safe-choice`

Use the cumulative patch `SAFE_CHOICE_v1.0.0-RC16_sync.patch` with the guarded publisher:

```bash
bash scripts/publish-development-branch.sh /absolute/path/SAFE_CHOICE_v1.0.0-RC16_sync.patch --push
```

The publisher refuses an existing target branch, never force-pushes, and does not modify `main` or `planning-docs`. It resolves dependencies, generates a lockfile in the connected clone, runs `npm ci`, dependency readiness, `npm audit`, build, Node tests and Python tests before pushing.

This ChatGPT execution did not push to GitHub. Confirm the current remote base HEAD and review the staged diff before accepting the new branch.
