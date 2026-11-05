import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:provider/provider.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../app/theme.dart';
import '../../core/api_client.dart';
import '../../core/async_view.dart';
import '../../core/session.dart';
import '../../data/models.dart';
import '../../shared/format.dart';
import '../../shared/widgets.dart';

/// Boost payment. Starting it creates the boost on the server. Live payments open Flutterwave. Mock mode confirms at once.
class BoostPaymentScreen extends StatefulWidget {
  const BoostPaymentScreen({
    super.key,
    required this.listingId,
    required this.planId,
  });

  final String listingId;
  final String planId;

  @override
  State<BoostPaymentScreen> createState() => _BoostPaymentScreenState();
}

class _BoostPaymentScreenState extends State<BoostPaymentScreen> {
  bool _busy = false;

  Future<void> _pay(SessionController session, BoostPlan plan) async {
    setState(() => _busy = true);
    try {
      final checkout = await session.api.startBoost(widget.listingId, plan.id);
      if (checkout.isMock) {
        await session.api.completeMockPayment(checkout.txRef);
      } else {
        await launchUrl(
          Uri.parse(checkout.paymentLink),
          mode: LaunchMode.inAppBrowserView,
        );
      }
      if (!mounted) return;
      context.go(
        '/boost/${widget.listingId}/success?boost=${checkout.boostId}&plan=${plan.id}',
      );
    } on ApiException catch (error) {
      if (mounted) {
        ScaffoldMessenger.of(
          context,
        ).showSnackBar(SnackBar(content: Text(error.message)));
      }
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final session = context.read<SessionController>();
    return Scaffold(
      body: SafeArea(
        child: AsyncView<List<BoostPlan>>(
          load: session.api.boostPlans,
          builder: (context, plans, _) {
            final plan = plans.firstWhere(
              (plan) => plan.id == widget.planId,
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
                            : context.go('/boost/${widget.listingId}'),
                      ),
                      const SizedBox(width: 14),
                      Expanded(
                        child: Text(
                          'Payment',
                          style: SokoniText.title(size: 24),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 28),
                  SokoniCard(
                    padding: const EdgeInsets.all(16),
                    radius: 22,
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          'BOOST SUMMARY',
                          style: SokoniText.body(
                            size: 12,
                            color: SokoniColors.muted,
                            weight: FontWeight.w600,
                          ).copyWith(letterSpacing: 0.84),
                        ),
                        const SizedBox(height: 6),
                        _Row(
                          label: 'Plan',
                          value: '${plan.name} · ${plan.days} days',
                          strong: true,
                        ),
                        const _Row(label: 'Listing', value: 'Your advert'),
                        const Divider(height: 20),
                        Row(
                          children: [
                            Expanded(
                              child: Text('Total', style: SokoniText.h3()),
                            ),
                            Text(
                              formatKobo(plan.priceKobo),
                              style: SokoniText.body(
                                size: 26,
                                color: SokoniColors.forest,
                                weight: FontWeight.w600,
                              ),
                            ),
                          ],
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 18),
                  Text(
                    'Payments are processed securely by Flutterwave.',
                    style: SokoniText.small(),
                  ),
                  const Spacer(),
                  PrimaryButton(
                    label: _busy
                        ? 'Starting payment…'
                        : 'Pay ${formatKobo(plan.priceKobo)}',
                    onPressed: _busy ? null : () => _pay(session, plan),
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

class _Row extends StatelessWidget {
  const _Row({required this.label, required this.value, this.strong = false});

  final String label;
  final String value;
  final bool strong;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 6),
      child: Row(
        children: [
          Text(
            label,
            style: SokoniText.small(
              color: SokoniColors.muted,
            ).copyWith(fontSize: 14),
          ),
          const Spacer(),
          Text(
            value,
            style: SokoniText.body(
              size: 14,
              weight: strong ? FontWeight.w600 : FontWeight.w400,
            ),
          ),
        ],
      ),
    );
  }
}
