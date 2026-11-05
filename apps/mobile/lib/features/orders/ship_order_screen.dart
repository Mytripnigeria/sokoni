import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:go_router/go_router.dart';

import '../../app/theme.dart';
import '../../core/api_client.dart';
import '../../core/api_context.dart';
import '../../core/async_view.dart';
import '../../data/models.dart';
import '../../shared/form_widgets.dart';
import '../../shared/format.dart';
import '../../shared/widgets.dart';

/// Seller books the courier the buyer chose at checkout. The courier then collects from the pickup address.
class ShipOrderScreen extends StatefulWidget {
  const ShipOrderScreen({super.key, required this.orderId});

  final String orderId;

  @override
  State<ShipOrderScreen> createState() => _ShipOrderScreenState();
}

class _ShipOrderScreenState extends State<ShipOrderScreen> {
  bool _busy = false;
  String? _error;
  SentShipment? _sent;

  Future<void> _send() async {
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final sent = await context.api.sendOrder(widget.orderId);
      if (mounted) setState(() => _sent = sent);
    } on ApiException catch (error) {
      if (mounted) setState(() => _error = error.message);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: SafeArea(
        child: AsyncView<OrderDetail>(
          load: () => context.api.order(widget.orderId),
          builder: (context, order, _) {
            final sent = _sent;
            return Padding(
              padding: const EdgeInsets.fromLTRB(20, 12, 20, 24),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Row(
                    children: [
                      IconCircleButton(
                        icon: LucideIcons.x,
                        semanticLabel: 'Close',
                        onTap: () => context.canPop()
                            ? context.pop()
                            : context.go('/deal/${widget.orderId}'),
                      ),
                      const SizedBox(width: 14),
                      const PageTitle('Send your item', size: 24),
                    ],
                  ),
                  const SizedBox(height: 22),
                  if (sent != null) ...[
                    const SuccessBadge(icon: LucideIcons.truck),
                    const SizedBox(height: 18),
                    const Text(
                      'Courier booked',
                      textAlign: TextAlign.center,
                      style: TextStyle(
                        fontSize: 24,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                    const SizedBox(height: 8),
                    Text(
                      'Hand the parcel to ${order.courierName ?? 'the courier'} or wait for pickup. You will be paid once the buyer confirms.',
                      textAlign: TextAlign.center,
                      style: const TextStyle(
                        height: 1.5,
                        color: SokoniColors.body,
                      ),
                    ),
                    const Spacer(),
                    PrimaryButton(
                      label: 'Done',
                      onPressed: () => context.go('/deal/${widget.orderId}'),
                    ),
                  ] else ...[
                    SokoniCard(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            order.summary.listingTitle,
                            style: const TextStyle(fontWeight: FontWeight.w600),
                          ),
                          const SizedBox(height: 10),
                          _Line(
                            label: 'Courier',
                            value: order.courierName ?? 'Not chosen',
                          ),
                          _Line(
                            label: 'Deliver to',
                            value: order.deliveryAddress ?? 'Not set',
                          ),
                          _Line(
                            label: 'You receive',
                            value: formatKobo(order.summary.sellerEarningsKobo),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 16),
                    const Text(
                      'The courier collects from your pickup address. Keep the item ready. Booking uses the price the buyer agreed at checkout.',
                      style: TextStyle(
                        fontSize: 13,
                        height: 1.5,
                        color: SokoniColors.muted,
                      ),
                    ),
                    if (_error != null) ...[
                      const SizedBox(height: 12),
                      Text(
                        _error!,
                        style: const TextStyle(color: SokoniColors.danger),
                      ),
                    ],
                    const Spacer(),
                    PrimaryButton(
                      label: _busy
                          ? 'Booking…'
                          : 'Book ${order.courierName ?? 'courier'} pickup',
                      onPressed: _busy ? null : _send,
                    ),
                  ],
                ],
              ),
            );
          },
        ),
      ),
    );
  }
}

class _Line extends StatelessWidget {
  const _Line({required this.label, required this.value});

  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 5),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          SizedBox(
            width: 100,
            child: Text(
              label,
              style: const TextStyle(fontSize: 13, color: SokoniColors.muted),
            ),
          ),
          Expanded(child: Text(value, style: const TextStyle(fontSize: 14))),
        ],
      ),
    );
  }
}
