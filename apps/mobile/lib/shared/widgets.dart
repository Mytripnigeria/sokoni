import 'package:flutter/material.dart';

import '../app/theme.dart';

/// Round white icon button used in headers (back, favourite, notifications). 44px by default.
class IconCircleButton extends StatelessWidget {
  const IconCircleButton({
    super.key,
    required this.icon,
    required this.semanticLabel,
    this.onTap,
    this.size = 44,
    this.background = SokoniColors.surface,
    this.iconColor = SokoniColors.ink,
    this.borderColor,
  });

  final IconData icon;
  final String semanticLabel;
  final VoidCallback? onTap;
  final double size;
  final Color background;
  final Color iconColor;
  final Color? borderColor;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      button: true,
      label: semanticLabel,
      child: Material(
        color: background,
        shape: CircleBorder(
          side: borderColor == null
              ? BorderSide.none
              : BorderSide(color: borderColor!),
        ),
        child: InkWell(
          customBorder: const CircleBorder(),
          onTap: onTap,
          child: SizedBox(
            width: size,
            height: size,
            child: Icon(icon, color: iconColor, size: 22),
          ),
        ),
      ),
    );
  }
}

/// Full-width forest pill, 54px, white label. Use labelColor lime for the accent label.
class PrimaryButton extends StatelessWidget {
  const PrimaryButton({
    super.key,
    required this.label,
    required this.onPressed,
    this.labelColor = SokoniColors.surface,
    this.expand = true,
    this.height = 54,
  });

  final String label;
  final VoidCallback? onPressed;
  final Color labelColor;
  final bool expand;
  final double height;

  @override
  Widget build(BuildContext context) {
    final enabled = onPressed != null;
    final button = Material(
      color: enabled ? SokoniColors.forest : SokoniColors.outline,
      borderRadius: BorderRadius.circular(999),
      child: InkWell(
        borderRadius: BorderRadius.circular(999),
        onTap: onPressed,
        child: SizedBox(
          height: height,
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 22),
            child: Center(
              child: Text(
                label,
                textAlign: TextAlign.center,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: SokoniText.body(
                  size: 16,
                  color: enabled ? labelColor : SokoniColors.surface,
                  weight: FontWeight.w600,
                ),
              ),
            ),
          ),
        ),
      ),
    );
    return expand ? SizedBox(width: double.infinity, child: button) : button;
  }
}

/// Outlined white pill, 54px, forest label.
class GhostButton extends StatelessWidget {
  const GhostButton({
    super.key,
    required this.label,
    required this.onPressed,
    this.expand = true,
  });

  final String label;
  final VoidCallback? onPressed;
  final bool expand;

  @override
  Widget build(BuildContext context) {
    final enabled = onPressed != null;
    final button = Material(
      color: SokoniColors.surface,
      shape: StadiumBorder(
        side: BorderSide(
          color: enabled ? SokoniColors.outline : SokoniColors.line,
        ),
      ),
      child: InkWell(
        customBorder: const StadiumBorder(),
        onTap: onPressed,
        child: SizedBox(
          height: 54,
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 22),
            child: Center(
              child: Text(
                label,
                textAlign: TextAlign.center,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: SokoniText.body(
                  size: 16,
                  color: enabled ? SokoniColors.forest : SokoniColors.muted,
                  weight: FontWeight.w600,
                ),
              ),
            ),
          ),
        ),
      ),
    );
    return expand ? SizedBox(width: double.infinity, child: button) : button;
  }
}

/// Pill filter chip: white with an outline, or forest when selected.
class SokoniChip extends StatelessWidget {
  const SokoniChip({
    super.key,
    required this.label,
    this.selected = false,
    this.onTap,
    this.height = 36,
  });

  final String label;
  final bool selected;
  final VoidCallback? onTap;
  final double height;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: selected ? SokoniColors.forest : SokoniColors.surface,
      shape: StadiumBorder(
        side: BorderSide(
          color: selected ? SokoniColors.forest : SokoniColors.outline,
        ),
      ),
      child: InkWell(
        customBorder: const StadiumBorder(),
        onTap: onTap,
        child: SizedBox(
          height: height,
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 16),
            child: Center(
              child: Text(
                label,
                maxLines: 1,
                style: SokoniText.body(
                  size: 14,
                  color: selected ? SokoniColors.surface : SokoniColors.ink,
                  weight: selected ? FontWeight.w600 : FontWeight.w500,
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// Forest tag with a lime label, placed over a photo (for example "11% off" or "Sold").
class DiscountTag extends StatelessWidget {
  const DiscountTag({super.key, required this.label});

  final String label;

  @override
  Widget build(BuildContext context) {
    return Container(
      height: 26,
      padding: const EdgeInsets.symmetric(horizontal: 10),
      alignment: Alignment.center,
      decoration: BoxDecoration(
        color: SokoniColors.forest,
        borderRadius: BorderRadius.circular(999),
      ),
      child: Text(
        label,
        style: SokoniText.body(
          size: 12,
          color: SokoniColors.lime,
          weight: FontWeight.w600,
        ),
      ),
    );
  }
}

/// Small outlined "Used" or "New" pill shown under a listing.
class ConditionPill extends StatelessWidget {
  const ConditionPill({super.key, required this.label});

  final String label;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
      decoration: BoxDecoration(
        color: SokoniColors.surface,
        border: Border.all(color: const Color(0xFFC9CEC5)),
        borderRadius: BorderRadius.circular(999),
      ),
      child: Text(
        label,
        style: SokoniText.body(size: 11, color: SokoniColors.muted),
      ),
    );
  }
}

/// Neutral photo panel with an optional caption, used until a real photo loads.
class PhotoPlaceholder extends StatelessWidget {
  const PhotoPlaceholder({
    super.key,
    required this.label,
    this.height,
    this.radius = 16,
  });

  final String label;
  final double? height;
  final double radius;

  @override
  Widget build(BuildContext context) {
    return Container(
      height: height,
      alignment: Alignment.center,
      decoration: BoxDecoration(
        color: SokoniColors.photo,
        borderRadius: BorderRadius.circular(radius),
      ),
      child: Text(
        label,
        style: SokoniText.body(size: 12, color: SokoniColors.muted),
      ),
    );
  }
}

/// Initials in a forest circle with a lime label.
class InitialsAvatar extends StatelessWidget {
  const InitialsAvatar({
    super.key,
    required this.initials,
    this.size = 44,
    this.dark = true,
  });

  final String initials;
  final double size;
  final bool dark;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: size,
      height: size,
      alignment: Alignment.center,
      decoration: BoxDecoration(
        color: dark ? SokoniColors.forest : SokoniColors.limeMid,
        shape: BoxShape.circle,
      ),
      child: Text(
        initials,
        style: SokoniText.body(
          size: size * 0.34,
          color: dark ? SokoniColors.lime : SokoniColors.forest,
          weight: FontWeight.w600,
        ),
      ),
    );
  }
}

/// Status label pill with explicit colours.
class StatusPill extends StatelessWidget {
  const StatusPill({
    super.key,
    required this.text,
    required this.background,
    required this.foreground,
  });

  final String text;
  final Color background;
  final Color foreground;

  @override
  Widget build(BuildContext context) {
    return Container(
      height: 26,
      padding: const EdgeInsets.symmetric(horizontal: 10),
      alignment: Alignment.center,
      decoration: BoxDecoration(
        color: background,
        borderRadius: BorderRadius.circular(999),
      ),
      child: Text(
        text,
        style: SokoniText.body(
          size: 12,
          color: foreground,
          weight: FontWeight.w600,
        ),
      ),
    );
  }
}

/// Screen title in the design's display style.
class PageTitle extends StatelessWidget {
  const PageTitle(this.title, {super.key, this.size = 30});

  final String title;
  final double size;

  @override
  Widget build(BuildContext context) {
    return Text(title, style: SokoniText.title(size: size));
  }
}

/// Uppercase eyebrow label above a group of controls.
class FieldLabel extends StatelessWidget {
  const FieldLabel(this.text, {super.key});

  final String text;

  @override
  Widget build(BuildContext context) {
    return Text(
      text.toUpperCase(),
      style: SokoniText.body(
        size: 12,
        color: SokoniColors.muted,
        weight: FontWeight.w600,
      ).copyWith(letterSpacing: 0.96),
    );
  }
}

/// White rounded card. The design uses 18–22px radii depending on size.
class SokoniCard extends StatelessWidget {
  const SokoniCard({
    super.key,
    required this.child,
    this.padding = const EdgeInsets.all(16),
    this.radius = 18,
    this.color = SokoniColors.surface,
  });

  final Widget child;
  final EdgeInsetsGeometry padding;
  final double radius;
  final Color color;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: padding,
      decoration: BoxDecoration(
        color: color,
        borderRadius: BorderRadius.circular(radius),
      ),
      child: child,
    );
  }
}

/// Horizontally scrolling row of chips with the design's 8px gap.
class HorizontalChipRow extends StatelessWidget {
  const HorizontalChipRow({super.key, required this.children, this.gap = 8});

  final List<Widget> children;
  final double gap;

  @override
  Widget build(BuildContext context) {
    return SingleChildScrollView(
      scrollDirection: Axis.horizontal,
      child: Row(
        children: [
          for (var i = 0; i < children.length; i++) ...[
            if (i > 0) SizedBox(width: gap),
            children[i],
          ],
        ],
      ),
    );
  }
}
