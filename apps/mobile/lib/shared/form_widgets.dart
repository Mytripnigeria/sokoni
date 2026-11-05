import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../app/theme.dart';

/// Small label above a form control.
class FormLabel extends StatelessWidget {
  const FormLabel(this.text, {super.key, this.trailing});

  final String text;
  final String? trailing;

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        Expanded(
          child: Text(
            text,
            style: SokoniText.body(size: 13, weight: FontWeight.w600),
          ),
        ),
        if (trailing != null) Text(trailing!, style: SokoniText.small()),
      ],
    );
  }
}

/// Text field from the design: white, 14px radius, 1px outline (2px moss when focused).
class SokoniTextField extends StatelessWidget {
  const SokoniTextField({
    super.key,
    required this.label,
    this.controller,
    this.hint,
    this.counter,
    this.prefix,
    this.suffixIcon,
    this.keyboardType,
    this.maxLines = 1,
    this.focused = false,
    this.readOnly = false,
    this.onTap,
    this.onChanged,
    this.obscureText = false,
  });

  final String label;
  final TextEditingController? controller;
  final String? hint;
  final String? counter;
  final Widget? prefix;
  final IconData? suffixIcon;
  final TextInputType? keyboardType;
  final int maxLines;
  final bool focused;
  final bool readOnly;
  final VoidCallback? onTap;
  final ValueChanged<String>? onChanged;
  final bool obscureText;

  @override
  Widget build(BuildContext context) {
    final border = OutlineInputBorder(
      borderRadius: BorderRadius.circular(14),
      borderSide: BorderSide(
        color: focused ? SokoniColors.moss : SokoniColors.outline,
        width: focused ? 2 : 1,
      ),
    );
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        FormLabel(label, trailing: counter),
        const SizedBox(height: 8),
        TextField(
          controller: controller,
          readOnly: readOnly,
          onTap: onTap,
          onChanged: onChanged,
          maxLines: obscureText ? 1 : maxLines,
          obscureText: obscureText,
          keyboardType: keyboardType,
          style: SokoniText.body(size: 15),
          decoration: InputDecoration(
            hintText: hint,
            hintStyle: SokoniText.body(size: 15, color: SokoniColors.muted),
            filled: true,
            fillColor: SokoniColors.surface,
            contentPadding: EdgeInsets.symmetric(
              horizontal: 16,
              vertical: maxLines > 1 ? 14 : 0,
            ),
            constraints: BoxConstraints(minHeight: maxLines > 1 ? 0 : 48),
            prefixIcon: prefix,
            prefixIconConstraints: const BoxConstraints(minHeight: 0),
            suffixIcon: suffixIcon == null
                ? null
                : Icon(suffixIcon, color: SokoniColors.muted),
            border: border,
            enabledBorder: border,
            focusedBorder: border.copyWith(
              borderSide: const BorderSide(color: SokoniColors.moss, width: 2),
            ),
          ),
        ),
      ],
    );
  }
}

/// Confirmation badge: a lime circle with a forest icon.
class SuccessBadge extends StatelessWidget {
  const SuccessBadge({super.key, required this.icon});

  final IconData icon;

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Container(
        width: 96,
        height: 96,
        decoration: const BoxDecoration(
          color: SokoniColors.lime,
          shape: BoxShape.circle,
        ),
        child: Icon(icon, size: 40, color: SokoniColors.ink),
      ),
    );
  }
}

/// Radio-style row: white card, forest outline when selected.
class SelectableOptionRow extends StatelessWidget {
  const SelectableOptionRow({
    super.key,
    required this.selected,
    required this.onTap,
    required this.title,
    required this.subtitle,
    this.trailing,
  });

  final bool selected;
  final VoidCallback onTap;
  final String title;
  final String subtitle;
  final Widget? trailing;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: SokoniColors.surface,
      borderRadius: BorderRadius.circular(18),
      child: InkWell(
        borderRadius: BorderRadius.circular(18),
        onTap: onTap,
        child: Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(18),
            border: Border.all(
              color: selected ? SokoniColors.forest : SokoniColors.outline,
              width: selected ? 2 : 1,
            ),
          ),
          child: Row(
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      title,
                      style: SokoniText.body(size: 15, weight: FontWeight.w600),
                    ),
                    const SizedBox(height: 2),
                    Text(subtitle, style: SokoniText.small()),
                  ],
                ),
              ),
              trailing ??
                  Icon(
                    selected ? LucideIcons.circleDot : LucideIcons.circle,
                    color: selected
                        ? SokoniColors.forest
                        : SokoniColors.outline,
                  ),
            ],
          ),
        ),
      ),
    );
  }
}

/// Rounded square with a centred icon, for lists of actions.
class IconTile extends StatelessWidget {
  const IconTile({
    super.key,
    required this.icon,
    this.size = 40,
    this.dark = false,
    this.background,
    this.color,
  });

  final IconData icon;
  final double size;
  final bool dark;
  final Color? background;
  final Color? color;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: size,
      height: size,
      decoration: BoxDecoration(
        color: background ?? (dark ? SokoniColors.forest : SokoniColors.mint),
        borderRadius: BorderRadius.circular(14),
      ),
      child: Icon(
        icon,
        color: color ?? (dark ? SokoniColors.lime : SokoniColors.forest),
        size: size * 0.5,
      ),
    );
  }
}
