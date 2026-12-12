# Template: Flutter + Firebase (free path)

Starter pieces for Severino's first template: a Flutter app deployed to Firebase Hosting by GitHub Actions, inside the free Spark plan.

Included so far:

- `.github/workflows/deploy-preview.yml` — preview channel per pull request (expires in 7 days).
- `.github/workflows/deploy-live.yml` — live deploy on merge to `main`.

Both gate on `flutter analyze` + `flutter test`, build Flutter Web, and deploy `build/web`. Replace `YOUR_FIREBASE_PROJECT_ID` and create the `FIREBASE_SERVICE_ACCOUNT` secret via `firebase init hosting:github`.

Still to add: Flutter app scaffold, `firebase.json`, Firestore rules + tests, emulator config. See `docs/deploy-flutter-firebase.md` and the skills in `skills/flutter-firebase-setup`, `skills/firebase-security-rules`, and `skills/deploy-flutter-firebase`.
