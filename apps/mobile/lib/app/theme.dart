import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';

/// Colours from the Sokoni mobile design canvas.
abstract final class SokoniColors {
  static const background = Color(0xFFF5F5F2);
  static const surface = Color(0xFFFFFFFF);
  static const ink = Color(0xFF16201C);
  static const forest = Color(0xFF22403A);
  static const lime = Color(0xFFD9F27C);
  static const limeMid = Color(0xFFE4F5B6);
  static const limeSoft = Color(0xFFF0F9DC);
  static const dangerSoft = Color(0xFFFBEDED);
  static const moss = Color(0xFF3D7016);
  static const muted = Color(0xFF666C68);
  static const body = Color(0xFF4B524E);
  static const line = Color(0xFFE4E6E1);
  static const outline = Color(0xFFD5D9D1);
  static const chip = Color(0xFFECEEEA);
  static const photo = Color(0xFFE7E9E4);
  static const mint = Color(0xFFEEF5E4);
  static const warnBackground = Color(0xFFFBEBD9);
  static const warnText = Color(0xFF8A4B00);
  static const danger = Color(0xFF9B2C2C);
  static const scrim = Color(0x7316201C);
  static const sheetScrim = Color(0x7316201C);
}

/// Text styles from the design. Every style uses Hanken Grotesk.
abstract final class SokoniText {
  static TextStyle _base(
    double size,
    FontWeight weight, {
    Color color = SokoniColors.ink,
    double? height,
    double? letterSpacing,
  }) => GoogleFonts.hankenGrotesk(
    fontSize: size,
    fontWeight: weight,
    color: color,
    height: height,
    letterSpacing: letterSpacing,
  );

  /// Screen titles: 30px, semibold, tight.
  static TextStyle title({double size = 30}) =>
      _base(size, FontWeight.w600, height: 1.12, letterSpacing: -0.02 * size);

  /// Section headings: 22px semibold.
  static TextStyle h2({double size = 22}) =>
      _base(size, FontWeight.w600, letterSpacing: -0.01 * size);

  /// Card and group headings: 16px semibold.
  static TextStyle h3({double size = 16}) => _base(size, FontWeight.w600);

  static TextStyle body({
    double size = 15,
    Color color = SokoniColors.ink,
    FontWeight weight = FontWeight.w400,
  }) => _base(size, weight, color: color, height: 1.45);

  static TextStyle small({
    Color color = SokoniColors.muted,
    FontWeight weight = FontWeight.w400,
  }) => _base(13, weight, color: color, height: 1.45);

  static TextStyle link({double size = 14}) =>
      _base(size, FontWeight.w600, color: SokoniColors.moss);
}

ThemeData buildSokoniTheme() {
  final scheme =
      ColorScheme.fromSeed(
        seedColor: SokoniColors.forest,
        brightness: Brightness.light,
      ).copyWith(
        primary: SokoniColors.forest,
        onPrimary: SokoniColors.surface,
        secondary: SokoniColors.lime,
        onSecondary: SokoniColors.forest,
        surface: SokoniColors.background,
        onSurface: SokoniColors.ink,
        outline: SokoniColors.outline,
      );
  final base = ThemeData(useMaterial3: true, colorScheme: scheme);
  return base.copyWith(
    scaffoldBackgroundColor: SokoniColors.background,
    textTheme: GoogleFonts.hankenGroteskTextTheme(
      base.textTheme,
    ).apply(bodyColor: SokoniColors.ink, displayColor: SokoniColors.ink),
    dividerColor: SokoniColors.line,
    appBarTheme: const AppBarTheme(
      backgroundColor: SokoniColors.background,
      surfaceTintColor: Colors.transparent,
      elevation: 0,
      foregroundColor: SokoniColors.ink,
    ),
    splashFactory: InkRipple.splashFactory,
  );
}
