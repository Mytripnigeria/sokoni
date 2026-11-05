import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:go_router/go_router.dart';

import '../../app/theme.dart';
import '../../shared/form_widgets.dart';
import '../../shared/widgets.dart';

/// Shown after a listing goes live, as in the design.
class ListedScreen extends StatelessWidget {
  const ListedScreen({super.key, this.listingId});

  final String? listingId;

  @override
  Widget build(BuildContext context) {
    final id = listingId;
    return Scaffold(
      body: SafeArea(
        child: Stack(
          children: [
            Positioned(
              left: 20,
              right: 20,
              top: 12,
              child: Row(
                mainAxisAlignment: MainAxisAlignment.end,
                children: [
                  IconCircleButton(
                    icon: LucideIcons.x,
                    semanticLabel: 'Close',
                    onTap: () => context.go('/adverts'),
                  ),
                ],
              ),
            ),
            Positioned(
              left: 24,
              right: 24,
              top: 150,
              child: Column(
                children: [
                  const SuccessBadge(icon: LucideIcons.shieldCheck),
                  const SizedBox(height: 24),
                  Text(
                    'Your listing is live',
                    textAlign: TextAlign.center,
                    style: SokoniText.h2(size: 28),
                  ),
                  const SizedBox(height: 10),
                  Text(
                    "We'll notify you when someone sends an offer or buys with Safe Pay.",
                    textAlign: TextAlign.center,
                    style: SokoniText.body(
                      size: 14,
                      color: SokoniColors.body,
                    ).copyWith(height: 1.5),
                  ),
                ],
              ),
            ),
            Positioned(
              left: 20,
              right: 20,
              top: 424,
              child: SokoniCard(
                padding: const EdgeInsets.all(14),
                radius: 20,
                child: Row(
                  children: [
                    Container(
                      width: 56,
                      height: 56,
                      decoration: BoxDecoration(
                        color: SokoniColors.photo,
                        borderRadius: BorderRadius.circular(12),
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            'Your new listing',
                            style: SokoniText.body(
                              size: 15,
                              weight: FontWeight.w600,
                            ),
                          ),
                          Text(
                            'Listed on Sokoni · Safe Pay',
                            style: SokoniText.small(),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ),
            Positioned(
              left: 20,
              right: 20,
              bottom: 44,
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  PrimaryButton(
                    label: 'View listing',
                    onPressed: id == null
                        ? null
                        : () => context.go('/listing/$id'),
                  ),
                  const SizedBox(height: 12),
                  GhostButton(
                    label: 'Back to my adverts',
                    onPressed: () => context.go('/adverts'),
                  ),
                  if (id != null)
                    GestureDetector(
                      onTap: () => context.go('/boost/$id'),
                      child: Padding(
                        padding: const EdgeInsets.symmetric(vertical: 14),
                        child: Text(
                          'Boost your ad',
                          textAlign: TextAlign.center,
                          style: SokoniText.link(size: 15),
                        ),
                      ),
                    ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
