import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:go_router/go_router.dart';

import '../../app/theme.dart';
import '../../shared/widgets.dart';

/// Shared frame for the five sell steps, as in the design: close button, title, five-segment progress,
/// step label, scrolling body and a footer action.
class SellScaffold extends StatelessWidget {
  const SellScaffold({
    super.key,
    required this.step,
    required this.stepLabel,
    required this.children,
    required this.footer,
    this.completed = false,
  });

  /// Current step, from 1 to 5.
  final int step;
  final String stepLabel;
  final List<Widget> children;
  final Widget footer;

  /// When true, every segment is filled. Used on the review step.
  final bool completed;

  @override
  Widget build(BuildContext context) {
    final bottom = MediaQuery.paddingOf(context).bottom;
    return Scaffold(
      body: SafeArea(
        bottom: false,
        child: Stack(
          children: [
            Positioned(
              left: 20,
              right: 20,
              top: 12,
              child: Row(
                children: [
                  IconCircleButton(
                    icon: LucideIcons.x,
                    semanticLabel: 'Close',
                    size: 40,
                    onTap: () => context.go('/adverts'),
                  ),
                  const Expanded(
                    child: Text(
                      'List your item',
                      textAlign: TextAlign.center,
                      style: TextStyle(
                        fontSize: 16,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ),
                  const SizedBox(width: 40),
                ],
              ),
            ),
            Positioned(
              left: 20,
              right: 20,
              top: 68,
              child: _Progress(step: step, completed: completed),
            ),
            Positioned(
              left: 20,
              right: 20,
              top: 90,
              child: Text(stepLabel, style: SokoniText.small()),
            ),
            Positioned(
              left: 20,
              right: 20,
              top: 118,
              bottom: 118 + bottom,
              child: ListView(padding: EdgeInsets.zero, children: children),
            ),
            Positioned(left: 20, right: 20, bottom: 40, child: footer),
          ],
        ),
      ),
    );
  }
}

class _Progress extends StatelessWidget {
  const _Progress({required this.step, required this.completed});

  final int step;
  final bool completed;

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        for (var i = 1; i <= 5; i++) ...[
          if (i > 1) const SizedBox(width: 6),
          Expanded(
            child: Container(
              height: 4,
              decoration: BoxDecoration(
                color: (completed || i <= step)
                    ? SokoniColors.moss
                    : const Color(0xFFDADDD6),
                borderRadius: BorderRadius.circular(2),
              ),
            ),
          ),
        ],
      ],
    );
  }
}
