import 'package:flutter/material.dart';

/// BeerMeUp visual identity: warm amber on cream, dark-brown ink.
///
/// Tasteful beer cues (amber, foam cream, deep brown) instead of clip-art:
/// the palette carries the theme, typography and spacing carry the polish.
/// No custom font is bundled, so the scale leans on weight and size.
abstract final class BeerColors {
  /// Dark brown used for text and the hero gradient.
  static const ink = Color(0xFF2A1708);

  /// Slightly softer brown for body copy.
  static const body = Color(0xFF3D2A18);

  /// Muted brown for secondary text (still AA on cream).
  static const muted = Color(0xFF6B5744);

  /// Deep amber: primary actions. White text on it passes AA.
  static const amber = Color(0xFF8F5200);

  /// Brighter amber for accents on dark surfaces and highlights.
  static const amberBright = Color(0xFFD98A16);

  /// Pale amber fill for chips, badges and icon discs.
  static const amberPale = Color(0xFFFFE3B3);

  /// Foam cream: page background.
  static const cream = Color(0xFFFFF8EC);

  /// Warm white: card surface.
  static const card = Color(0xFFFFFDF8);

  /// Hairline borders on cream.
  static const outline = Color(0xFFE3D2B8);

  /// "Cheapest price" / approve green.
  static const success = Color(0xFF2E7D32);
  static const successPale = Color(0xFFE3F2E1);

  /// Hero gradient, dark stout brown into amber.
  static const heroGradient = LinearGradient(
    begin: Alignment.topLeft,
    end: Alignment.bottomRight,
    colors: [Color(0xFF241203), Color(0xFF5C3205), Color(0xFF9C5A00)],
  );
}

/// Builds the app-wide Material 3 theme.
abstract final class BeerTheme {
  static ThemeData light() {
    final scheme = ColorScheme.fromSeed(
      seedColor: BeerColors.amberBright,
      brightness: Brightness.light,
    ).copyWith(
      primary: BeerColors.amber,
      onPrimary: Colors.white,
      primaryContainer: BeerColors.amberPale,
      onPrimaryContainer: const Color(0xFF3D2400),
      secondary: const Color(0xFF7A4A21),
      onSecondary: Colors.white,
      secondaryContainer: const Color(0xFFF6E3CE),
      onSecondaryContainer: const Color(0xFF3A2410),
      tertiary: BeerColors.success,
      onTertiary: Colors.white,
      tertiaryContainer: BeerColors.successPale,
      onTertiaryContainer: const Color(0xFF173D1A),
      surface: BeerColors.cream,
      onSurface: BeerColors.ink,
      onSurfaceVariant: BeerColors.muted,
      surfaceContainerLowest: BeerColors.card,
      surfaceContainerLow: const Color(0xFFFFF3DF),
      surfaceContainer: const Color(0xFFFBEBD2),
      surfaceContainerHigh: const Color(0xFFF6E0BE),
      outline: const Color(0xFFB99B78),
      outlineVariant: BeerColors.outline,
      error: const Color(0xFFB3261E),
      onError: Colors.white,
      errorContainer: const Color(0xFFF9DEDC),
      onErrorContainer: const Color(0xFF5F1410),
    );

    const radius = BorderRadius.all(Radius.circular(16));
    const buttonShape = WidgetStatePropertyAll<OutlinedBorder>(
      RoundedRectangleBorder(borderRadius: radius),
    );
    const buttonText = TextStyle(fontSize: 16, fontWeight: FontWeight.w700);

    return ThemeData(
      useMaterial3: true,
      colorScheme: scheme,
      scaffoldBackgroundColor: BeerColors.cream,
      textTheme: const TextTheme(
        displaySmall: TextStyle(
          fontSize: 36,
          height: 1.1,
          fontWeight: FontWeight.w800,
          letterSpacing: -0.5,
          color: BeerColors.ink,
        ),
        headlineMedium: TextStyle(
          fontSize: 28,
          height: 1.15,
          fontWeight: FontWeight.w800,
          letterSpacing: -0.3,
          color: BeerColors.ink,
        ),
        headlineSmall: TextStyle(
          fontSize: 23,
          height: 1.2,
          fontWeight: FontWeight.w800,
          color: BeerColors.ink,
        ),
        titleLarge: TextStyle(
          fontSize: 20,
          height: 1.25,
          fontWeight: FontWeight.w700,
          color: BeerColors.ink,
        ),
        titleMedium: TextStyle(
          fontSize: 16,
          height: 1.3,
          fontWeight: FontWeight.w700,
          color: BeerColors.ink,
        ),
        titleSmall: TextStyle(
          fontSize: 14,
          height: 1.3,
          fontWeight: FontWeight.w700,
          color: BeerColors.ink,
        ),
        bodyLarge: TextStyle(
          fontSize: 16,
          height: 1.45,
          color: BeerColors.body,
        ),
        bodyMedium: TextStyle(
          fontSize: 14.5,
          height: 1.45,
          color: BeerColors.body,
        ),
        bodySmall: TextStyle(
          fontSize: 12.5,
          height: 1.4,
          color: BeerColors.muted,
        ),
        labelLarge: TextStyle(
          fontSize: 14,
          fontWeight: FontWeight.w700,
          color: BeerColors.ink,
        ),
        labelMedium: TextStyle(
          fontSize: 12.5,
          fontWeight: FontWeight.w600,
          color: BeerColors.muted,
        ),
      ),
      cardTheme: const CardThemeData(
        color: BeerColors.card,
        elevation: 1,
        shadowColor: Color(0x332A1708),
        margin: EdgeInsets.zero,
        clipBehavior: Clip.antiAlias,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.all(Radius.circular(20)),
          side: BorderSide(color: BeerColors.outline),
        ),
      ),
      filledButtonTheme: const FilledButtonThemeData(
        style: ButtonStyle(
          minimumSize: WidgetStatePropertyAll(Size.fromHeight(52)),
          padding: WidgetStatePropertyAll(
            EdgeInsets.symmetric(horizontal: 24, vertical: 14),
          ),
          shape: buttonShape,
          textStyle: WidgetStatePropertyAll(buttonText),
        ),
      ),
      outlinedButtonTheme: const OutlinedButtonThemeData(
        style: ButtonStyle(
          minimumSize: WidgetStatePropertyAll(Size.fromHeight(52)),
          padding: WidgetStatePropertyAll(
            EdgeInsets.symmetric(horizontal: 20, vertical: 14),
          ),
          shape: buttonShape,
          textStyle: WidgetStatePropertyAll(buttonText),
          side: WidgetStatePropertyAll(
            BorderSide(color: BeerColors.amber, width: 1.4),
          ),
        ),
      ),
      textButtonTheme: const TextButtonThemeData(
        style: ButtonStyle(
          minimumSize: WidgetStatePropertyAll(Size(48, 48)),
          padding: WidgetStatePropertyAll(
            EdgeInsets.symmetric(horizontal: 16, vertical: 12),
          ),
          shape: buttonShape,
          textStyle: WidgetStatePropertyAll(buttonText),
        ),
      ),
      iconButtonTheme: const IconButtonThemeData(
        style: ButtonStyle(
          minimumSize: WidgetStatePropertyAll(Size(48, 48)),
        ),
      ),
      floatingActionButtonTheme: const FloatingActionButtonThemeData(
        backgroundColor: BeerColors.amber,
        foregroundColor: Colors.white,
        elevation: 3,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.all(Radius.circular(18)),
        ),
        extendedTextStyle: buttonText,
      ),
      inputDecorationTheme: const InputDecorationTheme(
        filled: true,
        fillColor: BeerColors.card,
        contentPadding: EdgeInsets.symmetric(horizontal: 16, vertical: 16),
        labelStyle: TextStyle(
          fontSize: 15,
          fontWeight: FontWeight.w600,
          color: BeerColors.muted,
        ),
        hintStyle: TextStyle(fontSize: 15, color: Color(0xFF9A8468)),
        helperStyle: TextStyle(fontSize: 12.5, color: BeerColors.muted),
        prefixIconColor: BeerColors.amber,
        suffixIconColor: BeerColors.amber,
        border: OutlineInputBorder(
          borderRadius: radius,
          borderSide: BorderSide(color: BeerColors.outline),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: radius,
          borderSide: BorderSide(color: BeerColors.outline),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: radius,
          borderSide: BorderSide(color: BeerColors.amber, width: 2),
        ),
        errorBorder: OutlineInputBorder(
          borderRadius: radius,
          borderSide: BorderSide(color: Color(0xFFB3261E)),
        ),
        focusedErrorBorder: OutlineInputBorder(
          borderRadius: radius,
          borderSide: BorderSide(color: Color(0xFFB3261E), width: 2),
        ),
      ),
      chipTheme: const ChipThemeData(
        backgroundColor: Color(0xFFFFF0D6),
        labelStyle: TextStyle(
          fontSize: 12.5,
          fontWeight: FontWeight.w700,
          color: Color(0xFF5C3A08),
        ),
        iconTheme: IconThemeData(color: BeerColors.amber, size: 18),
        padding: EdgeInsets.symmetric(horizontal: 8, vertical: 4),
        side: BorderSide.none,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.all(Radius.circular(999)),
        ),
      ),
      segmentedButtonTheme: const SegmentedButtonThemeData(
        style: ButtonStyle(
          minimumSize: WidgetStatePropertyAll(Size.fromHeight(48)),
          textStyle: WidgetStatePropertyAll(
            TextStyle(fontSize: 15, fontWeight: FontWeight.w700),
          ),
        ),
      ),
      listTileTheme: const ListTileThemeData(
        minTileHeight: 56,
        contentPadding: EdgeInsets.symmetric(horizontal: 16, vertical: 8),
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.all(Radius.circular(16)),
        ),
      ),
      dividerTheme: const DividerThemeData(
        color: BeerColors.outline,
        thickness: 1,
        space: 1,
      ),
      progressIndicatorTheme: const ProgressIndicatorThemeData(
        color: BeerColors.amber,
      ),
      snackBarTheme: const SnackBarThemeData(
        backgroundColor: BeerColors.ink,
        contentTextStyle: TextStyle(fontSize: 14.5, color: Color(0xFFFFF3DF)),
        behavior: SnackBarBehavior.floating,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.all(Radius.circular(14)),
        ),
      ),
    );
  }
}
