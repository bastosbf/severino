import 'dart:async';

import 'package:firebase_core/firebase_core.dart';
import 'package:flutter/material.dart';

/// The only feedback entry point (docs/ux-system.md in Severino).
///
/// One component per job:
/// - transient confirmation/error -> [showAppFeedback] snackbar: replaces
///   (never stacks), auto-dismisses, dismissible, one objective line;
/// - standing condition the user must fix -> [AppNoticeBar]: at most one
///   visible, capped height, max 2 lines, dismissible, tap goes to the fix;
/// - field errors -> inline under the field (form code, not here);
/// - dialog -> irreversible/blocking decisions only (call sites,
///   sparingly); never a form — data entry is a screen/page.
///
/// Direct `SnackBar(` construction outside this file and any
/// `MaterialBanner` in lib/ fail the Severino gate: a persistent banner for
/// a transient event, or stacked notices, is how a notice wall ships.
enum AppFeedbackKind { success, error }

/// The single door from an error object to visible text. Provider
/// messages (`[firebase_auth/...]`, Firestore codes, exception
/// toString) never reach the user: map the code to one plain line
/// naming what failed and the next step, else [fallback]. The one
/// pass-through is a short authored [StateError] message (app code
/// throwing a plain-language rule violation), never `Bad state: ...`.
/// tool/feedback_gate.mjs fails raw error rendering outside this.
String friendlyErrorMessage(
  Object? error, {
  String fallback = 'Could not complete that. Try again.',
}) {
  if (error is TimeoutException) {
    return 'That took too long. Check your connection and try again.';
  }
  if (error is StateError) {
    final message = error.message.trim();
    if (message.isNotEmpty &&
        message.length <= 90 &&
        !message.startsWith('Bad state')) {
      return message;
    }
    return fallback;
  }
  if (error is FirebaseException) {
    return switch (error.code) {
      'invalid-email' => 'Enter a valid email address.',
      'invalid-credential' ||
      'wrong-password' ||
      'user-not-found' =>
        'Email or password is incorrect.',
      'email-already-in-use' => 'An account already exists for this email.',
      'weak-password' => 'Choose a stronger password.',
      'requires-recent-login' => 'Sign in again to continue.',
      'too-many-requests' => 'Too many attempts. Wait a moment and retry.',
      'network-request-failed' ||
      'unavailable' ||
      'deadline-exceeded' =>
        'Check your connection and try again.',
      'permission-denied' ||
      'unauthenticated' =>
        'You do not have access to do that.',
      'not-found' => 'That item no longer exists.',
      'already-exists' => 'That already exists.',
      _ => fallback,
    };
  }
  return fallback;
}

/// Error feedback for a caught error: mapped copy, error styling.
void showAppError(BuildContext context, Object? error, {String? fallback}) {
  showAppFeedback(
    context,
    friendlyErrorMessage(
      error,
      fallback: fallback ?? 'Could not complete that. Try again.',
    ),
    kind: AppFeedbackKind.error,
  );
}

void showAppFeedback(
  BuildContext context,
  String message, {
  AppFeedbackKind kind = AppFeedbackKind.success,
  String? actionLabel,
  VoidCallback? onAction,
}) {
  final messenger = ScaffoldMessenger.of(context);
  // Replace, never stack: the newest message wins, queue depth stays 1.
  messenger.hideCurrentSnackBar();
  final scheme = Theme.of(context).colorScheme;
  final isError = kind == AppFeedbackKind.error;
  messenger.showSnackBar(
    SnackBar(
      backgroundColor: isError ? scheme.errorContainer : scheme.inverseSurface,
      content: Semantics(
        liveRegion: true,
        label: isError ? 'Error: $message' : 'Done: $message',
        child: Row(
          children: [
            Icon(
              isError ? Icons.error_outline : Icons.check_circle_outline,
              color:
                  isError ? scheme.onErrorContainer : scheme.onInverseSurface,
              size: 20,
            ),
            const SizedBox(width: 8),
            Expanded(
              child: Text(
                message,
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
                style: TextStyle(
                  color: isError
                      ? scheme.onErrorContainer
                      : scheme.onInverseSurface,
                ),
              ),
            ),
          ],
        ),
      ),
      behavior: SnackBarBehavior.floating,
      showCloseIcon: true,
      duration: Duration(
        seconds:
            actionLabel != null ? 6 : (kind == AppFeedbackKind.error ? 8 : 4),
      ),
      action: actionLabel == null
          ? null
          : SnackBarAction(label: actionLabel, onPressed: onAction ?? () {}),
    ),
  );
}

/// Slim standing-condition notice. Render at most one per screen; height is
/// capped so notices can never dominate the first viewport (budget: notices
/// <=12% of mobile viewport height combined, single notice <=72dp).
class AppNoticeBar extends StatelessWidget {
  const AppNoticeBar({
    super.key,
    required this.message,
    this.actionLabel,
    this.onAction,
    this.onDismiss,
  });

  final String message;
  final String? actionLabel;
  final VoidCallback? onAction;

  /// Null only when the condition blocks the core journey.
  final VoidCallback? onDismiss;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Semantics(
      liveRegion: true,
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxHeight: 72),
        child: Material(
          color: scheme.secondaryContainer,
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
            child: Row(
              children: [
                Expanded(
                  child: Text(
                    message,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(color: scheme.onSecondaryContainer),
                  ),
                ),
                if (actionLabel != null && onAction != null)
                  TextButton(onPressed: onAction, child: Text(actionLabel!)),
                if (onDismiss != null)
                  IconButton(
                    icon: const Icon(Icons.close, size: 20),
                    tooltip: 'Dismiss',
                    onPressed: onDismiss,
                  ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
