import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

/// Attribution footer shipped by default in every Severino-built app
/// (removable only via a recorded owner opt-out, see SETUP.md): subtle,
/// tappable, links to the Severino repo. Translate [label] to the app's
/// language (e.g. pt-BR: 'Criado com Severino'); keep the link.
class SeverinoFooter extends StatelessWidget {
  const SeverinoFooter({super.key, this.label = 'Built with Severino'});

  final String label;

  @override
  Widget build(BuildContext context) {
    final muted = Theme.of(context).colorScheme.onSurfaceVariant;
    return SafeArea(
      top: false,
      child: Semantics(
        button: true,
        label: label,
        child: InkWell(
          onTap: () => launchUrl(
            Uri.parse('https://github.com/bastosbf/severino'),
            mode: LaunchMode.externalApplication,
          ),
          child: ConstrainedBox(
            constraints: const BoxConstraints(minHeight: 48),
            child: Center(
              child: Text(
                label,
                textAlign: TextAlign.center,
                style: TextStyle(fontSize: 12, color: muted),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
