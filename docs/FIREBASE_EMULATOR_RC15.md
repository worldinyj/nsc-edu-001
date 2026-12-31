# Firebase Emulator verification — RC15

This procedure uses local Firebase emulators only. It refuses project IDs that do not start with `demo-` and hardcodes loopback emulator hosts.

Prerequisites in a connected development environment:
- Node.js 22 and reviewed npm dependencies installed.
- Firebase CLI installed by the operator.
- `firebase-admin` installed from the project manifest.
- Java runtime available for the Firestore emulator.

Run:

```bash
npm run test:firebase:emulator
```

The runner starts Auth and Firestore emulators using `firebase.json`, runs `tests/firebase.emulator.mjs`, and stops the emulators afterward. It must not be pointed at a production Firebase project. This test is not a substitute for a separately approved cloud integration test.
