import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:provider/provider.dart';

import '../../app/theme.dart';
import '../../core/session.dart';
import '../../data/models.dart';
import '../../shared/format.dart';
import '../../shared/widgets.dart';
import '../../core/async_view.dart';

/// Boost plans. The prices and copy come from `GET /boost-plans`.
class BoostPlanScreen extends StatefulWidget {
  const BoostPlanScreen({super.key, required this.listingId});

  final String listingId;

  @override
  State<BoostPlanScreen> createState() => _BoostPlanScreenState();
}

class _BoostPlanScreenState extends State<BoostPlanScreen> {
  /// The plan the buyer has picked. Standard is the default when the list loads.
  String _selected = 'PLUS';

  @override
  Widget build(BuildContext context) {
    final api = context.read<SessionController>().api;
    return Scaffold(
      body: SafeArea(
        child: AsyncView<List<BoostPlan>>(
          load: api.boostPlans,
          builder: (context, plans, _) {
            final selected = plans.firstWhere(
              (plan) => plan.id == _selected,
              orElse: () => plans.first,
            );
            return Padding(
              padding: const EdgeInsets.fromLTRB(20, 12, 20, 40),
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
                            : context.go('/listing/${widget.listingId}'),
                      ),
                      const SizedBox(width: 14),
                      Expanded(
                        child: Text(
                          'Boost your ad',
                          style: SokoniText.title(size: 24),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 28),
                  Text(
                    'Boosted listings are shown first in their category, so more buyers see them.',
                    style: SokoniText.small(),
                  ),
                  const SizedBox(height: 16),
                  Expanded(
                    child: ListView(
                      padding: EdgeInsets.zero,
                      children: [
                        for (final plan in plans) ...[
                          _PlanCard(
                            name: plan.name,
                            detail: '${plan.days} days · ${plan.description}',
                            price: formatKobo(plan.priceKobo),
                            selected: plan.id == selected.id,
                            popular: plan.id == 'PLUS',
                            onTap: () => setState(() => _selected = plan.id),
                          ),
                          const SizedBox(height: 14),
                        ],
                      ],
                    ),
                  ),
                  const SizedBox(height: 16),
                  PrimaryButton(
                    label:
                        'Continue to payment · ${formatKobo(selected.priceKobo)}',
                    onPressed: () => context.push(
                      '/boost/${widget.listingId}/pay?plan=${selected.id}',
                    ),
                  ),
                ],
              ),
            );
          },
        ),
      ),
    );
  }
}

class _PlanCard extends StatelessWidget {
  const _PlanCard({
    required this.name,
    required this.detail,
    required this.price,
    required this.selected,
    required this.popular,
    required this.onTap,
  });

  final String name;
  final String detail;
  final String price;
  final bool selected;
  final bool popular;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Stack(
      clipBehavior: Clip.none,
      children: [
        GestureDetector(
          onTap: onTap,
          child: Container(
            padding: EdgeInsets.all(selected ? 15 : 16),
            decoration: BoxDecoration(
              color: SokoniColors.surface,
              borderRadius: BorderRadius.circular(22),
              border: Border.all(
                color: selected ? SokoniColors.moss : SokoniColors.outline,
                width: selected ? 2 : 1,
              ),
            ),
            child: Row(
              children: [
                Icon(
                  selected ? LucideIcons.circleDot : LucideIcons.circle,
                  size: 20,
                  color: selected ? SokoniColors.moss : const Color(0xFFA9AFA8),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(name, style: SokoniText.h3()),
                      Text(detail, style: SokoniText.small()),
                    ],
                  ),
                ),
                const SizedBox(width: 10),
                Text(
                  price,
                  style: SokoniText.body(size: 16, weight: FontWeight.w700),
                ),
              ],
            ),
          ),
        ),
        if (popular)
          Positioned(
            right: 14,
            top: -10,
            child: Container(
              height: 22,
              padding: const EdgeInsets.symmetric(horizontal: 10),
              alignment: Alignment.center,
              decoration: BoxDecoration(
                color: SokoniColors.forest,
                borderRadius: BorderRadius.circular(999),
              ),
              child: Text(
                'Most popular',
                style: SokoniText.body(
                  size: 11,
                  color: SokoniColors.lime,
                  weight: FontWeight.w600,
                ),
              ),
            ),
          ),
      ],
    );
  }
}
