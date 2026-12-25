import 'package:firebase_analytics/firebase_analytics.dart';
import 'package:flutter/foundation.dart';

/// Intentional metrics: instrument the project's critical points only
/// (activation/first value, primary-journey completion, key
/// write/conversion, drop-off/error/empty states, admin/moderation).
/// The spec names 3-5 events max, tied to the success metric — no
/// metric spam, never PII in names or parameters. Screen views come
/// from the observer in app.dart; custom events go through here so
/// naming stays consistent (snake_case) and failures never crash UX.
class AppAnalytics {
  AppAnalytics(this._analytics);

  final FirebaseAnalytics? _analytics;

  /// Set by [init] in main(); call sites use `AppAnalytics.current`.
  static AppAnalytics current = AppAnalytics(null);

  static Future<AppAnalytics> init() async {
    try {
      final analytics = FirebaseAnalytics.instance;
      await analytics.logAppOpen();
      return current = AppAnalytics(analytics);
    } catch (e) {
      // Analytics not enabled in console yet: no-op, don't crash.
      debugPrint('Analytics unavailable: $e');
      return current = AppAnalytics(null);
    }
  }

  FirebaseAnalytics? get instance => _analytics;

  Future<void> log(String name, [Map<String, Object>? parameters]) async {
    try {
      await _analytics?.logEvent(name: name, parameters: parameters);
    } catch (e) {
      debugPrint('Analytics event $name failed: $e');
    }
  }

  // Example critical point: the key write. Rename per spec, e.g.
  // first_value_reached, journey_completed, item_created.
  Future<void> noteCreated() => log('note_created');
  Future<void> noteDeleted() => log('note_deleted');
  Future<void> dataExported() => log('data_exported');
  Future<void> roleChanged() => log('role_changed');
  Future<void> passwordRecoveryRequested() =>
      log('password_recovery_requested');
}
