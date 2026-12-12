// Firebase options for project beermeup-4b086 (web only in v1).
// Public client config; security comes from Firestore rules + Auth.
import 'package:firebase_core/firebase_core.dart' show FirebaseOptions;
import 'package:flutter/foundation.dart' show kIsWeb;

class DefaultFirebaseOptions {
  static FirebaseOptions get currentPlatform {
    if (kIsWeb) return web;
    throw UnsupportedError('Beer Prices v1 is web-only.');
  }

  static const FirebaseOptions web = FirebaseOptions(
    apiKey: 'AIzaSyCD5U0hVua01hTxVVJk6mQ8tKSvclhgI-g',
    appId: '1:593179167849:web:0559f79a3b21c7210666f8',
    messagingSenderId: '593179167849',
    projectId: 'beermeup-4b086',
    authDomain: 'beermeup-4b086.firebaseapp.com',
    storageBucket: 'beermeup-4b086.firebasestorage.app',
    measurementId: 'G-FNLBQEZHKB',
  );
}
