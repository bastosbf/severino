import 'package:flutter/material.dart';

/// The only feedback entry point (docs/ux-system.md in Severino).
///
/// One component per job:
/// - transient confirmation/error -> [showAppFeedback] snackbar: replaces
///   (never stacks), auto-dismisses, dismissible, one objective line;
/// - standing condition the user must fix -> [AppNoticeBar]: at most one
///   visible, capped height, max 2 lines, dismissible, tap goes to the fix;
/// - field errors -> inline under the field (form code, not here);
/// - dialog -> irreversible/blocking decisions only (call sites, sparingly).
///
/// Direct `SnackBar(` construction outside this file and any
/// `MaterialBanner` in lib/ fail the Severino gate: a persistent banner for
/// a transient event, or stacked notices, is how a notice wall ships.
enum AppFeedbackKind { success, error }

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
  messenger.showSnackBar(
    SnackBar(
      content: Text(message, maxLines: 2, overflow: TextOverflow.ellipsis),
      behavior: SnackBarBehavior.floating,
      showCloseIcon: true,
      duration: Duration(
        seconds: actionLabel != null ? 6 : (kind == AppFeedbackKind.error ? 8 : 4),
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
