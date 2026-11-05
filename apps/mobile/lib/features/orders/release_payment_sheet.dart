import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../app/theme.dart';
import '../../core/api_client.dart';
import '../../core/api_context.dart';
import '../../data/models.dart';
import '../../shared/format.dart';
import '../../shared/widgets.dart';

/// Confirms receipt, as in the design. Releasing the money is final, so the sheet says so before the buyer commits.
/// Returns true when the order completed.
Future<bool?> showReleasePaymentSheet(BuildContext context, OrderDetail order) {
  return showModalBottomSheet<bool>(
    context: context,
    backgroundColor: Colors.transparent,
    barrierColor: const Color(0x7316201C),
    builder: (sheetContext) => _ReleaseSheet(order: order, parent: context),
  );
}

class _ReleaseSheet extends StatefulWidget {
  const _ReleaseSheet({required this.order, required this.parent});

  final OrderDetail order;
  final BuildContext parent;

  @override
  State<_ReleaseSheet> createState() => _ReleaseSheetState();
}

class _ReleaseSheetState extends State<_ReleaseSheet> {
  bool _busy = false;
  String? _error;

  Future<void> _confirm() async {
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await widget.parent.api.confirmDelivery(widget.order.id);
      if (mounted) Navigator.of(context).pop(true);
    } on ApiException catch (error) {
      if (mounted) setState(() => _error = error.message);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final seller = widget.order.summary.counterpartyName;
    final first = seller.split(' ').first;
    final amount = widget.order.summary.sellerEarningsKobo;
    final agreed = widget.order.itemPriceKobo;
    return Align(
      alignment: Alignment.bottomCenter,
      child: Container(
        padding: const EdgeInsets.fromLTRB(22, 14, 22, 30),
        decoration: const BoxDecoration(
          color: SokoniColors.surface,
          borderRadius: BorderRadius.vertical(top: Radius.circular(28)),
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              width: 40,
              height: 5,
              decoration: BoxDecoration(
                color: SokoniColors.outline,
                borderRadius: BorderRadius.circular(3),
              ),
            ),
            const SizedBox(height: 18),
            Container(
              width: 96,
              height: 96,
              alignment: Alignment.center,
              decoration: const BoxDecoration(
                color: SokoniColors.lime,
                shape: BoxShape.circle,
              ),
              child: const Icon(
                LucideIcons.shieldCheck,
                size: 36,
                color: SokoniColors.ink,
              ),
            ),
            const SizedBox(height: 22),
            Text(
              'Release ${formatKobo(amount)} to $seller?',
              textAlign: TextAlign.center,
              style: SokoniText.h2(size: 24).copyWith(height: 1.2),
            ),
            const SizedBox(height: 10),
            Text(
              "Only do this if you checked the item and it is as described. $first is paid right away and this can't be undone.",
              textAlign: TextAlign.center,
              style: SokoniText.body(
                size: 14,
                color: SokoniColors.body,
              ).copyWith(height: 1.5),
            ),
            const SizedBox(height: 12),
            Text(
              'Amount after the 3% seller fee on ${formatKobo(agreed)}.',
              textAlign: TextAlign.center,
              style: SokoniText.small(
                color: SokoniColors.body,
              ).copyWith(fontSize: 13),
            ),
            if (_error != null) ...[
              const SizedBox(height: 12),
              Text(
                _error!,
                style: SokoniText.small(color: SokoniColors.danger),
              ),
            ],
            const SizedBox(height: 24),
            PrimaryButton(
              label: _busy ? 'Releasing…' : 'Yes, pay $first now',
              onPressed: _busy ? null : _confirm,
            ),
            const SizedBox(height: 8),
            GestureDetector(
              onTap: () => Navigator.of(context).pop(false),
              child: Padding(
                padding: const EdgeInsets.symmetric(vertical: 8),
                child: Text('Not yet', style: SokoniText.link(size: 16)),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
