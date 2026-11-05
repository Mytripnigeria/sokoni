import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:go_router/go_router.dart';

import '../../app/theme.dart';
import '../../shared/format.dart';
import '../../shared/widgets.dart';

/// Withdrawal sent, as in the design. The balance is already updated; the bank may take a moment to credit.
class WithdrawSuccessScreen extends StatelessWidget {
  const WithdrawSuccessScreen({
    super.key,
    required this.amountKobo,
    this.reference,
  });

  /// The amount withdrawn, before the transfer fee.
  final int amountKobo;
  final String? reference;

  @override
  Widget build(BuildContext context) {
    final net = amountKobo - 5000;
    final now = DateTime.now();
    return Scaffold(
      body: SafeArea(
        child: Stack(
          children: [
            Positioned(
              left: 0,
              right: 0,
              top: 60,
              child: Center(
                child: Container(
                  width: 230,
                  height: 230,
                  alignment: Alignment.center,
                  decoration: const BoxDecoration(
                    color: Color(0xFFF0F9DC),
                    shape: BoxShape.circle,
                  ),
                  child: Container(
                    width: 170,
                    height: 170,
                    alignment: Alignment.center,
                    decoration: const BoxDecoration(
                      color: Color(0xFFE4F5B6),
                      shape: BoxShape.circle,
                    ),
                    child: Container(
                      width: 110,
                      height: 110,
                      alignment: Alignment.center,
                      decoration: const BoxDecoration(
                        color: SokoniColors.lime,
                        shape: BoxShape.circle,
                      ),
                      child: const Icon(
                        LucideIcons.check,
                        size: 48,
                        color: SokoniColors.forest,
                      ),
                    ),
                  ),
                ),
              ),
            ),
            Positioned(
              left: 24,
              right: 24,
              top: 370,
              child: Column(
                children: [
                  Text(
                    'Withdrawal on its way',
                    textAlign: TextAlign.center,
                    style: SokoniText.title(size: 26),
                  ),
                  const SizedBox(height: 10),
                  Text(
                    '${formatKobo(net)} is heading to your bank account. Most transfers arrive within minutes, and no later than 24 hours.',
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
              top: 548,
              child: SokoniCard(
                padding: const EdgeInsets.symmetric(horizontal: 16),
                radius: 22,
                child: Column(
                  children: [
                    _Row(label: 'Reference', value: reference ?? '—'),
                    _Row(label: 'Date', value: formatDate(now)),
                    _Row(
                      label: 'Status',
                      value: 'Processing',
                      pill: true,
                      last: true,
                    ),
                  ],
                ),
              ),
            ),
            Positioned(
              left: 20,
              right: 20,
              bottom: 40,
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  GhostButton(
                    label: 'View transactions',
                    onPressed: () => context.go('/withdraw/history'),
                  ),
                  const SizedBox(height: 12),
                  PrimaryButton(
                    label: 'Done',
                    onPressed: () => context.go('/account'),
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

class _Row extends StatelessWidget {
  const _Row({
    required this.label,
    required this.value,
    this.pill = false,
    this.last = false,
  });

  final String label;
  final String value;
  final bool pill;
  final bool last;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(vertical: 13),
      decoration: BoxDecoration(
        border: last
            ? null
            : const Border(bottom: BorderSide(color: SokoniColors.line)),
      ),
      child: Row(
        children: [
          Text(label, style: SokoniText.small().copyWith(fontSize: 14)),
          const Spacer(),
          if (pill)
            StatusPill(
              text: value,
              background: SokoniColors.warnBackground,
              foreground: SokoniColors.warnText,
            )
          else
            Text(
              value,
              style: SokoniText.body(size: 14, weight: FontWeight.w600),
            ),
        ],
      ),
    );
  }
}
