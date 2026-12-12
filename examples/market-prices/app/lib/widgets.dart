import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

import 'services.dart';
import 'theme.dart';

/// Shared presentation pieces: hero header, chips, banners and the
/// loading/empty states every screen uses. No business logic here.

/// Icon for a place category value (`bar`, `market`, ...).
IconData categoryIcon(String category) => switch (category) {
      'bar' => Icons.sports_bar,
      'market' => Icons.shopping_cart,
      'restaurant' => Icons.restaurant,
      _ => Icons.place,
    };

/// Human distance: `350 m`, `1,2 km`, `12 km`.
String formatDistanceKm(double km) {
  if (km < 1) return '${(km * 1000).round()} m';
  if (km < 10) return '${km.toStringAsFixed(1).replaceAll('.', ',')} km';
  return '${km.round()} km';
}

/// `2026-12-12` -> `12/12/2026`; anything unexpected passes through.
String formatDateKey(String dateKey) {
  final parts = dateKey.split('-');
  if (parts.length != 3) return dateKey;
  return '${parts[2]}/${parts[1]}/${parts[0]}';
}

/// Standard sub-page app bar: cream, bold ink title, no shadow.
AppBar beerAppBar(BuildContext context, String title, {List<Widget>? actions}) {
  return AppBar(
    title: Text(title),
    actions: actions,
    backgroundColor: BeerColors.cream,
    foregroundColor: BeerColors.ink,
    elevation: 0,
    scrolledUnderElevation: 0,
    titleTextStyle: Theme.of(context).textTheme.titleLarge,
  );
}

/// Gradient hero with foam-bubble accents, logo disc and tagline.
///
/// Used big and centered on sign-in, compact with actions on home.
class BeerHero extends StatelessWidget {
  const BeerHero({
    super.key,
    required this.tagline,
    this.actions = const [],
    this.centered = false,
  });

  final String tagline;
  final List<Widget> actions;
  final bool centered;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final name = Text(
      'BeerMeUp',
      textAlign: centered ? TextAlign.center : TextAlign.start,
      style: textTheme.displaySmall?.copyWith(color: Colors.white),
    );
    final tag = Text(
      tagline,
      textAlign: centered ? TextAlign.center : TextAlign.start,
      style: textTheme.bodyLarge?.copyWith(color: const Color(0xFFFFE9C7)),
    );
    final logo = Container(
      width: centered ? 76 : 56,
      height: centered ? 76 : 56,
      decoration: const BoxDecoration(
        shape: BoxShape.circle,
        color: BeerColors.amberPale,
      ),
      child: Icon(
        Icons.sports_bar,
        size: centered ? 40 : 30,
        color: BeerColors.amber,
        semanticLabel: 'BeerMeUp',
      ),
    );

    final content = centered
        ? Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              logo,
              const SizedBox(height: 16),
              name,
              const SizedBox(height: 6),
              tag,
            ],
          )
        : Row(
            crossAxisAlignment: CrossAxisAlignment.center,
            children: [
              logo,
              const SizedBox(width: 14),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  mainAxisSize: MainAxisSize.min,
                  children: [name, const SizedBox(height: 2), tag],
                ),
              ),
              ...actions,
            ],
          );

    return ClipRRect(
      borderRadius: const BorderRadius.vertical(bottom: Radius.circular(28)),
      child: Container(
        width: double.infinity,
        decoration: const BoxDecoration(gradient: BeerColors.heroGradient),
        child: Stack(
          children: [
            const Positioned(top: -36, right: -24, child: _Bubble(size: 128)),
            const Positioned(top: 24, right: 72, child: _Bubble(size: 34)),
            const Positioned(bottom: -28, left: -16, child: _Bubble(size: 92)),
            const Positioned(bottom: 30, left: 96, child: _Bubble(size: 22)),
            SafeArea(
              bottom: false,
              child: Center(
                child: ConstrainedBox(
                  constraints: const BoxConstraints(maxWidth: 760),
                  child: Padding(
                    padding: EdgeInsets.fromLTRB(
                      20,
                      centered ? 40 : 20,
                      20,
                      centered ? 44 : 28,
                    ),
                    child: content,
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// Decorative foam bubble on the hero gradient.
class _Bubble extends StatelessWidget {
  const _Bubble({required this.size});

  final double size;

  @override
  Widget build(BuildContext context) {
    return ExcludeSemantics(
      child: Container(
        width: size,
        height: size,
        decoration: BoxDecoration(
          shape: BoxShape.circle,
          color: Colors.white.withValues(alpha: 0.08),
        ),
      ),
    );
  }
}

/// Pill with the category icon and pt-BR label (Bar, Mercado, ...).
class CategoryChip extends StatelessWidget {
  const CategoryChip({super.key, required this.category});

  final String category;

  @override
  Widget build(BuildContext context) {
    return Chip(
      avatar: Icon(categoryIcon(category), size: 18),
      label: Text(categoryLabel(category)),
      materialTapTargetSize: MaterialTapTargetSize.shrinkWrap,
      visualDensity: VisualDensity.compact,
    );
  }
}

/// Small pill badge, e.g. "Mais barato" or "Você está aqui".
class InfoBadge extends StatelessWidget {
  const InfoBadge({
    super.key,
    required this.icon,
    required this.label,
    this.background = BeerColors.successPale,
    this.foreground = const Color(0xFF1E5B24),
  });

  final IconData icon;
  final String label;
  final Color background;
  final Color foreground;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
      decoration: BoxDecoration(
        color: background,
        borderRadius: const BorderRadius.all(Radius.circular(999)),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(icon, size: 16, color: foreground),
          const SizedBox(width: 5),
          Text(
            label,
            style: TextStyle(
              fontSize: 12.5,
              fontWeight: FontWeight.w800,
              color: foreground,
            ),
          ),
        ],
      ),
    );
  }
}

/// Section heading with a leading icon and optional trailing widget.
class SectionTitle extends StatelessWidget {
  const SectionTitle({
    super.key,
    required this.icon,
    required this.title,
    this.trailing,
  });

  final IconData icon;
  final String title;
  final Widget? trailing;

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        Icon(icon, size: 22, color: BeerColors.amber),
        const SizedBox(width: 8),
        Expanded(
          child: Text(title, style: Theme.of(context).textTheme.titleLarge),
        ),
        if (trailing != null) trailing!,
      ],
    );
  }
}

/// Soft banner for info/error messages, with an optional retry action.
class InfoBanner extends StatelessWidget {
  const InfoBanner({
    super.key,
    required this.message,
    this.icon = Icons.info_outline,
    this.isError = false,
    this.actionLabel,
    this.onAction,
  });

  final String message;
  final IconData icon;
  final bool isError;
  final String? actionLabel;
  final VoidCallback? onAction;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final background =
        isError ? scheme.errorContainer : scheme.secondaryContainer;
    final foreground =
        isError ? scheme.onErrorContainer : scheme.onSecondaryContainer;
    return Container(
      padding: const EdgeInsets.fromLTRB(16, 12, 12, 12),
      decoration: BoxDecoration(
        color: background,
        borderRadius: const BorderRadius.all(Radius.circular(16)),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.center,
        children: [
          Icon(icon, color: foreground, size: 22),
          const SizedBox(width: 10),
          Expanded(
            child: Text(
              message,
              style: Theme.of(context)
                  .textTheme
                  .bodyMedium
                  ?.copyWith(color: foreground),
            ),
          ),
          if (actionLabel != null && onAction != null)
            TextButton(onPressed: onAction, child: Text(actionLabel!)),
        ],
      ),
    );
  }
}

/// Centered spinner with a friendly line of copy.
class LoadingState extends StatelessWidget {
  const LoadingState({super.key, required this.message});

  final String message;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 48, horizontal: 24),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          const CircularProgressIndicator(),
          const SizedBox(height: 16),
          Text(
            message,
            textAlign: TextAlign.center,
            style: Theme.of(context).textTheme.bodyLarge,
          ),
        ],
      ),
    );
  }
}

/// Friendly empty state: icon disc, title, copy and up to two CTAs.
class EmptyState extends StatelessWidget {
  const EmptyState({
    super.key,
    required this.icon,
    required this.title,
    required this.message,
    this.actionLabel,
    this.onAction,
    this.actionIcon = Icons.add_location_alt,
    this.secondaryLabel,
    this.onSecondary,
  });

  final IconData icon;
  final String title;
  final String message;
  final String? actionLabel;
  final VoidCallback? onAction;
  final IconData actionIcon;
  final String? secondaryLabel;
  final VoidCallback? onSecondary;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 32, horizontal: 24),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Container(
            width: 84,
            height: 84,
            decoration: const BoxDecoration(
              shape: BoxShape.circle,
              color: BeerColors.amberPale,
            ),
            child: Icon(icon, size: 42, color: BeerColors.amber),
          ),
          const SizedBox(height: 18),
          Text(
            title,
            textAlign: TextAlign.center,
            style: textTheme.headlineSmall,
          ),
          const SizedBox(height: 8),
          Text(
            message,
            textAlign: TextAlign.center,
            style: textTheme.bodyLarge
                ?.copyWith(color: BeerColors.muted),
          ),
          if (actionLabel != null && onAction != null) ...[
            const SizedBox(height: 22),
            FilledButton.icon(
              onPressed: onAction,
              icon: Icon(actionIcon),
              label: Text(actionLabel!),
            ),
          ],
          if (secondaryLabel != null && onSecondary != null) ...[
            const SizedBox(height: 8),
            TextButton(onPressed: onSecondary, child: Text(secondaryLabel!)),
          ],
        ],
      ),
    );
  }
}

/// Centers page content in a readable column on wide (web) screens.
class PageColumn extends StatelessWidget {
  const PageColumn({super.key, required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) {
    return Center(
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 760),
        child: child,
      ),
    );
  }
}

/// Beer product photo with rounded corners; falls back to the beer icon
/// while loading, on error, or when no imageUrl is set.
class BeerImage extends StatelessWidget {
  const BeerImage({super.key, required this.imageUrl, this.size = 64});

  final String? imageUrl;
  final double size;

  @override
  Widget build(BuildContext context) {
    final fallback = Container(
      width: size,
      height: size,
      decoration: const BoxDecoration(
        shape: BoxShape.circle,
        color: BeerColors.amberPale,
      ),
      child: Icon(Icons.sports_bar, size: size * 0.5, color: BeerColors.amber),
    );
    final url = imageUrl?.trim() ?? '';
    if (url.isEmpty) return fallback;
    return ClipRRect(
      borderRadius: BorderRadius.circular(14),
      child: Image.network(
        url,
        width: size,
        height: size,
        fit: BoxFit.contain,
        semanticLabel: 'Foto da cerveja',
        loadingBuilder: (context, child, progress) =>
            progress == null ? child : fallback,
        errorBuilder: (context, error, stack) => fallback,
      ),
    );
  }
}

/// Attribution footer: every Severino-built app carries it. Subtle,
/// tappable, links to the Severino repo.
class SeverinoFooter extends StatelessWidget {
  const SeverinoFooter({super.key});

  @override
  Widget build(BuildContext context) {
    return SafeArea(
      top: false,
      child: InkWell(
        onTap: () => launchUrl(
          Uri.parse('https://github.com/bastosbf/severino'),
          mode: LaunchMode.externalApplication,
        ),
        child: const Padding(
          padding: EdgeInsets.symmetric(vertical: 10),
          child: Text(
            'Criado com Severino',
            textAlign: TextAlign.center,
            style: TextStyle(fontSize: 12, color: BeerColors.muted),
          ),
        ),
      ),
    );
  }
}
