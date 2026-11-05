import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:go_router/go_router.dart';

import '../../app/theme.dart';
import '../../core/api_context.dart';
import '../../core/async_view.dart';
import '../../data/models.dart';
import '../../shared/format.dart';
import '../../shared/widgets.dart';

/// Withdrawal history: every payout the seller has requested, newest first.
class WithdrawHistoryScreen extends StatelessWidget {
  const WithdrawHistoryScreen({super.key});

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
                        : context.go('/withdraw'),
                  ),
                  const SizedBox(width: 14),
                  Text('Withdrawals', style: SokoniText.title(size: 24)),
                ],
              ),
              const SizedBox(height: 18),
              Expanded(
                child: AsyncView<List<Payout>>(
                  load: () => context.api.payouts(),
                  empty: (context) => Center(
                    child: Text(
                      'No withdrawals yet.',
                      style: SokoniText.small(),
                    ),
                  ),
                  builder: (context, payouts, _) => ListView.separated(
                    padding: const EdgeInsets.only(bottom: 40),
                    itemCount: payouts.length,
                    separatorBuilder: (_, _) => const SizedBox(height: 10),
                    itemBuilder: (context, i) => _PayoutRow(payout: payouts[i]),
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _PayoutRow extends StatelessWidget {
  const _PayoutRow({required this.payout});

  final Payout payout;

  @override
  Widget build(BuildContext context) {
    final (text, background, foreground) = switch (payout.status) {
      'SETTLED' => ('Sent', SokoniColors.mint, SokoniColors.moss),
      'FAILED' => ('Failed', SokoniColors.dangerSoft, SokoniColors.danger),
      _ => ('Processing', SokoniColors.warnBackground, SokoniColors.warnText),
    };
    return SokoniCard(
      padding: const EdgeInsets.all(16),
      radius: 20,
      child: Row(
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  formatKobo(payout.amountKobo),
                  style: SokoniText.body(size: 16, weight: FontWeight.w700),
                ),
                const SizedBox(height: 2),
                Text(
                  '${payout.bankName} •••• ${payout.accountLast4}${payout.createdAt == null ? '' : ' · ${formatDate(payout.createdAt!)}'}',
                  style: SokoniText.small(),
                ),
                if (payout.failureReason != null)
                  Text(
                    payout.failureReason!,
                    style: SokoniText.small(color: SokoniColors.danger),
                  ),
              ],
            ),
          ),
          StatusPill(
            text: text,
            background: background,
            foreground: foreground,
          ),
        ],
      ),
    );
  }
}
