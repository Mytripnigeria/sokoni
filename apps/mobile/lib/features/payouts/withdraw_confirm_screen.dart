import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:go_router/go_router.dart';

import '../../app/theme.dart';
import '../../core/api_client.dart';
import '../../core/api_context.dart';
import '../../shared/format.dart';
import '../../shared/widgets.dart';

/// Confirm withdrawal, as in the design. The server checks the balance again before any money moves.
class WithdrawConfirmScreen extends StatefulWidget {
  const WithdrawConfirmScreen({
    super.key,
    required this.bankAccountId,
    required this.amountKobo,
  });

  final String bankAccountId;
  final int amountKobo;

  @override
  State<WithdrawConfirmScreen> createState() => _WithdrawConfirmScreenState();
}

class _WithdrawConfirmScreenState extends State<WithdrawConfirmScreen> {
  bool _busy = false;
  String? _error;

  Future<void> _confirm() async {
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final payout = await context.api.requestPayout(
        bankAccountId: widget.bankAccountId,
        amountKobo: widget.amountKobo,
      );
      if (!mounted) return;
      if (payout.status == 'FAILED') {
        setState(
          () => _error =
              payout.failureReason ??
              'The bank rejected this transfer. Your balance is unchanged.',
        );
        return;
      }
      final reference = payout.id.substring(0, 8).toUpperCase();
      context.go(
        '/withdraw/success?amount=${widget.amountKobo}&ref=$reference',
      );
    } on ApiException catch (error) {
      if (mounted) setState(() => _error = error.message);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final fee = 5000;
    final net = widget.amountKobo - fee;
    return Scaffold(
      body: SafeArea(
        child: Stack(
          children: [
            Positioned(
              left: 20,
              right: 20,
              top: 56,
              child: Row(
                children: [
                  IconCircleButton(
                    icon: LucideIcons.chevronLeft,
                    semanticLabel: 'Back',
                    onTap: () => context.canPop()
                        ? context.pop()
                        : context.go('/withdraw'),
                  ),
                  const SizedBox(width: 14),
                  Expanded(
                    child: Text(
                      'Confirm withdrawal',
                      style: SokoniText.title(size: 24),
                    ),
                  ),
                ],
              ),
            ),
            Positioned(
              left: 20,
              right: 20,
              top: 132,
              child: Column(
                children: [
                  Text(
                    'YOU WITHDRAW',
                    style: SokoniText.body(
                      size: 12,
                      color: SokoniColors.muted,
                      weight: FontWeight.w600,
                    ).copyWith(letterSpacing: 0.84),
                  ),
                  const SizedBox(height: 10),
                  Text(
                    formatKobo(widget.amountKobo),
                    style: SokoniText.body(
                      size: 46,
                      weight: FontWeight.w600,
                    ).copyWith(letterSpacing: -0.92),
                  ),
                  const SizedBox(height: 10),
                  Container(
                    height: 28,
                    padding: const EdgeInsets.symmetric(horizontal: 12),
                    alignment: Alignment.center,
                    decoration: BoxDecoration(
                      color: SokoniColors.mint,
                      borderRadius: BorderRadius.circular(999),
                    ),
                    child: Text(
                      'Arrives within 24 hours',
                      style: SokoniText.body(
                        size: 13,
                        color: SokoniColors.moss,
                        weight: FontWeight.w600,
                      ),
                    ),
                  ),
                ],
              ),
            ),
            Positioned(
              left: 20,
              right: 20,
              top: 296,
              child: SokoniCard(
                padding: const EdgeInsets.symmetric(horizontal: 16),
                radius: 22,
                child: Column(
                  children: [
                    _Row(
                      label: 'To',
                      value: 'Your bank account',
                      stacked: true,
                    ),
                    _Row(
                      label: 'Withdrawal amount',
                      value: formatKobo(widget.amountKobo),
                    ),
                    _Row(label: 'Transfer fee', value: '−${formatKobo(fee)}'),
                    _Row(
                      label: 'You receive',
                      value: formatKobo(net),
                      bold: true,
                      last: true,
                    ),
                  ],
                ),
              ),
            ),
            Positioned(
              left: 20,
              right: 20,
              top: 548,
              child: Container(
                padding: const EdgeInsets.all(14),
                decoration: BoxDecoration(
                  color: SokoniColors.warnBackground,
                  borderRadius: BorderRadius.circular(20),
                ),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Icon(
                      LucideIcons.info,
                      size: 20,
                      color: SokoniColors.warnText,
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Text(
                        "Withdrawals can't be reversed. Check the account name before you confirm.",
                        style: SokoniText.small(
                          color: SokoniColors.warnText,
                        ).copyWith(height: 1.45),
                      ),
                    ),
                  ],
                ),
              ),
            ),
            if (_error != null)
              Positioned(
                left: 20,
                right: 20,
                top: 620,
                child: Text(
                  _error!,
                  textAlign: TextAlign.center,
                  style: SokoniText.small(color: SokoniColors.danger),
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
                  PrimaryButton(
                    label: _busy ? 'Sending…' : 'Confirm withdrawal',
                    onPressed: _busy ? null : _confirm,
                  ),
                  const SizedBox(height: 12),
                  GhostButton(
                    label: 'Edit amount',
                    onPressed: () => context.pop(),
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
    this.bold = false,
    this.last = false,
    this.stacked = false,
  });

  final String label;
  final String value;
  final bool bold;
  final bool last;
  final bool stacked;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(vertical: 14),
      decoration: BoxDecoration(
        border: last
            ? null
            : const Border(bottom: BorderSide(color: SokoniColors.line)),
      ),
      child: Row(
        children: [
          Text(
            label,
            style:
                SokoniText.small(
                  color: bold ? SokoniColors.ink : SokoniColors.muted,
                ).copyWith(
                  fontSize: 14,
                  fontWeight: bold ? FontWeight.w600 : FontWeight.w400,
                ),
          ),
          const Spacer(),
          Text(
            value,
            textAlign: TextAlign.right,
            style: SokoniText.body(
              size: bold ? 17 : 14,
              weight: bold ? FontWeight.w700 : FontWeight.w500,
              color: bold ? SokoniColors.forest : SokoniColors.ink,
            ),
          ),
        ],
      ),
    );
  }
}
