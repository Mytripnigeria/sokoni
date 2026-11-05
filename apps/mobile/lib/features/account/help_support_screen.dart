import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:go_router/go_router.dart';

import '../../app/theme.dart';
import '../../shared/form_widgets.dart';
import '../../shared/widgets.dart';

/// Help and support, as in the design. Topics and questions are static until a help centre exists.
class HelpSupportScreen extends StatelessWidget {
  const HelpSupportScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(20, 56, 20, 0),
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
                  Text('Help and support', style: SokoniText.title(size: 24)),
                ],
              ),
              const SizedBox(height: 16),
              Container(
                height: 52,
                padding: const EdgeInsets.symmetric(horizontal: 18),
                decoration: BoxDecoration(
                  color: SokoniColors.surface,
                  borderRadius: BorderRadius.circular(999),
                ),
                child: Row(
                  children: [
                    const Icon(LucideIcons.search, size: 22),
                    const SizedBox(width: 10),
                    Text(
                      'Describe your issue',
                      style: SokoniText.body(
                        size: 15,
                        color: SokoniColors.muted,
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 16),
              Expanded(
                child: ListView(
                  padding: const EdgeInsets.only(bottom: 110),
                  children: [
                    Text('TOPICS', style: _eyebrow),
                    const SizedBox(height: 10),
                    GridView.count(
                      crossAxisCount: 2,
                      mainAxisSpacing: 10,
                      crossAxisSpacing: 10,
                      childAspectRatio: 1.9,
                      shrinkWrap: true,
                      physics: const NeverScrollableScrollPhysics(),
                      children: const [
                        _Topic(
                          icon: LucideIcons.receipt,
                          title: 'Orders',
                          count: '12 articles',
                        ),
                        _Topic(
                          icon: LucideIcons.wallet,
                          title: 'Payments',
                          count: '9 articles',
                        ),
                        _Topic(
                          icon: LucideIcons.tag,
                          title: 'Selling',
                          count: '14 articles',
                        ),
                        _Topic(
                          icon: LucideIcons.user,
                          title: 'Account',
                          count: '7 articles',
                        ),
                      ],
                    ),
                    const SizedBox(height: 18),
                    Text('POPULAR QUESTIONS', style: _eyebrow),
                    const SizedBox(height: 10),
                    SokoniCard(
                      padding: const EdgeInsets.symmetric(horizontal: 16),
                      radius: 22,
                      child: Column(
                        children: [
                          for (final (i, q) in const [
                            (0, 'How does Safe Pay work?'),
                            (1, 'When will I get paid?'),
                            (2, 'Can I cancel an order?'),
                          ])
                            Container(
                              height: 54,
                              alignment: Alignment.centerLeft,
                              decoration: BoxDecoration(
                                border: i == 2
                                    ? null
                                    : const Border(
                                        bottom: BorderSide(
                                          color: SokoniColors.line,
                                        ),
                                      ),
                              ),
                              child: Row(
                                children: [
                                  Expanded(
                                    child: Text(
                                      q,
                                      style: SokoniText.body(size: 14),
                                    ),
                                  ),
                                  const Icon(
                                    LucideIcons.chevronRight,
                                    size: 20,
                                    color: Color(0xFF8A908B),
                                  ),
                                ],
                              ),
                            ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 16),
                    Container(
                      padding: const EdgeInsets.all(18),
                      decoration: BoxDecoration(
                        color: SokoniColors.forest,
                        borderRadius: BorderRadius.circular(22),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            children: [
                              Container(
                                width: 44,
                                height: 44,
                                alignment: Alignment.center,
                                decoration: const BoxDecoration(
                                  color: SokoniColors.lime,
                                  shape: BoxShape.circle,
                                ),
                                child: const Icon(
                                  LucideIcons.messageCircle,
                                  size: 20,
                                  color: SokoniColors.forest,
                                ),
                              ),
                              const SizedBox(width: 12),
                              Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    'Still need help?',
                                    style: SokoniText.body(
                                      size: 16,
                                      color: SokoniColors.surface,
                                      weight: FontWeight.w600,
                                    ),
                                  ),
                                  Text(
                                    'Our team replies within 24 hours.',
                                    style: SokoniText.small(
                                      color: const Color(0xFFC9D6CF),
                                    ),
                                  ),
                                ],
                              ),
                            ],
                          ),
                          const SizedBox(height: 14),
                          PrimaryButton(
                            label: 'Chat with support',
                            labelColor: SokoniColors.forest,
                            onPressed: () =>
                                ScaffoldMessenger.of(context).showSnackBar(
                                  const SnackBar(
                                    content: Text(
                                      'Support chat is coming soon.',
                                    ),
                                  ),
                                ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  static final _eyebrow = SokoniText.body(
    size: 12,
    color: SokoniColors.muted,
    weight: FontWeight.w600,
  ).copyWith(letterSpacing: 0.84);
}

class _Topic extends StatelessWidget {
  const _Topic({required this.icon, required this.title, required this.count});

  final IconData icon;
  final String title;
  final String count;

  @override
  Widget build(BuildContext context) {
    return SokoniCard(
      padding: const EdgeInsets.all(14),
      radius: 22,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          IconTile(icon: icon, size: 40),
          Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(title, style: SokoniText.h3(size: 15)),
              Text(count, style: SokoniText.small()),
            ],
          ),
        ],
      ),
    );
  }
}
