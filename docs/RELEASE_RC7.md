# RC7 — request integrity and local acceptance

## Changes
- Decode UTF-8 once after collecting bounded raw bytes, preserving Korean text across HTTP chunk boundaries. Reject malformed UTF-8 and non-object JSON. Require the Bearer authorization scheme; reject missing verified UID before session creation or join.
- Added deterministic four-hour expiry boundary and lost-response replay tests. This advances an injected clock, not a four-hour physical endurance trial.
- Added local acceptance runner and a separate fail-closed dependency audit command. No automatic installation, vulnerability fixes, cloud connections or deployment. The dependency check reports blocked without a reviewed package-lock.json; actual npm audit was not run.

## Verification
49 Node tests in 20 files and 5 Python tests passed across separate executions. The acceptance runner reached 38 Node passes before the outer execution limit; remaining 11 passed separately. Both HTTP workflows passed, including 100 participants and 200 votes. Static JavaScript syntax checks passed. No uninterrupted single-command pass claimed.

## Usage
From the project root with Node 22+, Python dependencies installed, and no production data or credentials:

    bash scripts/acceptance-local.sh
    bash scripts/check-dependencies.sh

Once a reviewed lockfile exists and network access is authorized:

    bash scripts/check-dependencies.sh --online-audit

Follow RELEASE_RC6.md for external validation and AI_STUDIO_V06.md for private preview. Actual SDK build, browser/device test, Docker, Firebase Emulator, AI Studio and classroom pilot remain unverified. The local acceptance runner is not an AI Studio import automation tool. Production remains blocked. No cloud changes, remote push or paid operations.
