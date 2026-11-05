import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:go_router/go_router.dart';

import '../../app/theme.dart';
import '../../data/design_samples.dart';
import '../../shared/widgets.dart';

/// Notifications, as in the design. The API has no notification feed yet, so the items come from design samples.
class NotificationsScreen extends StatelessWidget {
  const NotificationsScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final today = sampleNotifications.where((n) => n.today).toList();
    final earlier = sampleNotifications.where((n) => !n.today).toList();
    return Scaffold(
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(20, 12, 20, 0),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                children: [
                  IconCircleButton(
                    icon: LucideIcons.chevronLeft,
                    semanticLabel: 'Back',
                    onTap: () => context.canPop()
                        ? context.pop()
                        : context.go('/account'),
                  ),
                  const SizedBox(width: 14),
                  Text('Notifications', style: SokoniText.h2(size: 24)),
                ],
              ),
              const SizedBox(height: 14),
              Expanded(
                child: ListView(
                  padding: const EdgeInsets.only(bottom: 24),
                  children: [
                    _Group(title: 'Today', items: today),
                    const SizedBox(height: 16),
                    _Group(title: 'Earlier', items: earlier),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _Group extends StatelessWidget {
  const _Group({required this.title, required this.items});

  final String title;
  final List<({bool today, String text, String time, String kind})> items;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(
          title.toUpperCase(),
          style: SokoniText.body(
            size: 12,
            color: SokoniColors.muted,
            weight: FontWeight.w600,
          ).copyWith(letterSpacing: 0.96),
        ),
        const SizedBox(height: 10),
        for (final item in items) ...[
          _Item(
            text: item.text,
            time: item.time,
            kind: item.kind,
            unread: item.today && item.kind == 'offer',
          ),
          const SizedBox(height: 8),
        ],
      ],
    );
  }
}

class _Item extends StatelessWidget {
  const _Item({
    required this.text,
    required this.time,
    required this.kind,
    required this.unread,
  });

  final String text;
  final String time;
  final String kind;
  final bool unread;

  @override
  Widget build(BuildContext context) {
    final warn = kind == 'warning';
    final icon = switch (kind) {
      'shipping' => LucideIcons.truck,
      'success' => LucideIcons.check,
      'warning' => LucideIcons.circleAlert,
      'reminder' => LucideIcons.clock,
      _ => LucideIcons.messageCircle,
    };
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: SokoniColors.surface,
        borderRadius: BorderRadius.circular(18),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            width: 40,
            height: 40,
            alignment: Alignment.center,
            decoration: BoxDecoration(
              color: warn ? SokoniColors.warnBackground : SokoniColors.mint,
              shape: BoxShape.circle,
            ),
            child: Icon(
              icon,
              size: 20,
              color: warn ? SokoniColors.warnText : SokoniColors.moss,
            ),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  text,
                  style: SokoniText.body(
                    size: 14,
                    weight: unread ? FontWeight.w600 : FontWeight.w400,
                  ).copyWith(height: 1.4),
                ),
                const SizedBox(height: 4),
                Text(time, style: SokoniText.small()),
              ],
            ),
          ),
          if (unread)
            Container(
              width: 8,
              height: 8,
              margin: const EdgeInsets.only(top: 6, left: 8),
              decoration: const BoxDecoration(
                color: SokoniColors.moss,
                shape: BoxShape.circle,
              ),
            ),
        ],
      ),
    );
  }
}
