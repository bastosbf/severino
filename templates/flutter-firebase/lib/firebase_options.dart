// PLACEHOLDER — replace with your project's web config.
// Preferred: `flutterfire configure --platforms=web` regenerates this file.
// No Flutter SDK? Hand-writing it from the Firebase console web config is a
// supported fallback (see SETUP.md step 3) — keep this exact web-only shape.
// Do not add android/ios blocks or extra `show` names: an unused shown name
// (e.g. TargetPlatform with no mobile cases) fails `flutter analyze`.
import 'package:firebase_core/firebase_core.dart' show FirebaseOptions;
import 'package:flutter/foundation.dart' show defaultTargetPlatform, kIsWeb;

class DefaultFirebaseOptions {
  static FirebaseOptions get currentPlatform {
    if (kIsWeb) return web;
    switch (defaultTargetPlatform) {
      default:
        throw UnsupportedError(
          'DefaultFirebaseOptions not configured for this platform. '
          'Run `flutterfire configure` (see SETUP.md).',
        );
    }
  }

  static const FirebaseOptions web = FirebaseOptions(
    apiKey: 'REPLACE_ME',
    appId: 'REPLACE_ME',
    messagingSenderId: 'REPLACE_ME',
    projectId: 'YOUR_FIREBASE_PROJECT_ID',
    authDomain: 'YOUR_FIREBASE_PROJECT_ID.firebaseapp.com',
    storageBucket: 'YOUR_FIREBASE_PROJECT_ID.firebasestorage.app',
    measurementId: 'REPLACE_ME',
  );
}
