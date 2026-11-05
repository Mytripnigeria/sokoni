import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:go_router/go_router.dart';

import '../../app/theme.dart';
import '../../core/api_client.dart';
import '../../core/api_context.dart';
import '../../core/async_view.dart';
import '../../data/models.dart';
import '../../shared/format.dart';
import '../../shared/listing_photo.dart';
import '../../shared/widgets.dart';
import 'order_status.dart';
import 'release_payment_sheet.dart';

/// Your deal, as in the design: the item, the people, the progress and the next action.
class DealScreen extends StatefulWidget {
  const DealScreen({super.key, required this.orderId});

  final String orderId;

  @override
  State<DealScreen> createState() => _DealScreenState();
}

class _DealScreenState extends State<DealScreen> {
  final _reload = ValueNotifier<int>(0);

  @override
  void dispose() {
    _reload.dispose();
    super.dispose();
  }

  void _refresh() => _reload.value++;

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: SafeArea(
        bottom: false,
        child: ValueListenableBuilder<int>(
          valueListenable: _reload,
          builder: (context, _, _) => AsyncView<OrderDetail>(
            key: ValueKey(_reload.value),
            load: () => context.api.order(widget.orderId),
            builder: (context, order, _) => _body(context, order),
          ),
        ),
      ),
    );
  }

  Widget _body(BuildContext context, OrderDetail order) {
    final actions = _actions(context, order);
    return Stack(
      children: [
        Positioned(
          left: 20,
          right: 20,
          top: 12,
          child: Row(
            children: [
              IconCircleButton(
                icon: LucideIcons.chevronLeft,
                semanticLabel: 'Back',
                onTap: () => context.canPop()
                    ? context.pop()
                    : context.go('/account/orders'),
              ),
              const SizedBox(width: 14),
              Text('Your deal', style: SokoniText.h2(size: 24)),
            ],
          ),
        ),
        Positioned(
          left: 20,
          right: 20,
          top: 80,
          bottom: actions.isEmpty ? 40 : 132,
          child: ListView(
            padding: EdgeInsets.zero,
            children: [
              SokoniCard(
                padding: const EdgeInsets.all(16),
                radius: 20,
                child: Column(
                  children: [
                    Row(
                      children: [
                        SizedBox(
                          width: 52,
                          height: 52,
                          child: ListingPhoto(
                            url: order.summary.listingImageUrl,
                            height: 52,
                            radius: 12,
                          ),
                        ),
                        const SizedBox(width: 12),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                order.summary.listingTitle,
                                style: SokoniText.body(
                                  size: 15,
                                  weight: FontWeight.w600,
                                ),
                              ),
                              Text(
                                'Agreed at ${formatKobo(order.itemPriceKobo)}',
                                style: SokoniText.small(),
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 12),
                    const Divider(height: 1),
                    const SizedBox(height: 12),
                    Row(
                      children: [
                        InitialsAvatar(
                          initials: _initials(order.summary.counterpartyName),
                          size: 40,
                        ),
                        const SizedBox(width: 12),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                order.summary.counterpartyName,
                                style: SokoniText.body(
                                  size: 15,
                                  weight: FontWeight.w600,
                                ),
                              ),
                              Text(
                                order.isBuyer ? 'Seller' : 'Buyer',
                                style: SokoniText.small(),
                              ),
                            ],
                          ),
                        ),
                        StatusPill(
                          text: orderStatusLabel(
                            order.status,
                            isBuyer: order.isBuyer,
                          ),
                          background: orderStatusColours(
                            order.status,
                          ).background,
                          foreground: orderStatusColours(
                            order.status,
                          ).foreground,
                        ),
                      ],
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 12),
              SokoniCard(
                padding: const EdgeInsets.all(16),
                radius: 20,
                child: Column(
                  children: [
                    for (final step in _steps(order)) ...[
                      _StepRow(step: step),
                      if (step != _steps(order).last)
                        const SizedBox(height: 18),
                    ],
                  ],
                ),
              ),
              if (order.deliveryAddress != null) ...[
                const SizedBox(height: 12),
                SokoniCard(
                  padding: const EdgeInsets.all(16),
                  radius: 20,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'DELIVERING TO',
                        style: SokoniText.body(
                          size: 12,
                          color: SokoniColors.muted,
                          weight: FontWeight.w600,
                        ).copyWith(letterSpacing: 0.72),
                      ),
                      const SizedBox(height: 6),
                      Text(
                        order.deliveryAddress!,
                        style: SokoniText.body(size: 15),
                      ),
                      if (order.courierName != null) ...[
                        const SizedBox(height: 6),
                        Text(
                          'Courier: ${order.courierName}',
                          style: SokoniText.small(),
                        ),
                      ],
                    ],
                  ),
                ),
              ],
              if (order.trackingCode != null) ...[
                const SizedBox(height: 12),
                OutlinedButton(
                  onPressed: () => context.push('/orders/${order.id}/tracking'),
                  style: OutlinedButton.styleFrom(
                    foregroundColor: SokoniColors.moss,
                    side: const BorderSide(color: SokoniColors.moss),
                    shape: const StadiumBorder(),
                    minimumSize: const Size.fromHeight(44),
                  ),
                  child: Text(
                    'Track shipment',
                    style: SokoniText.body(
                      size: 14,
                      color: SokoniColors.moss,
                      weight: FontWeight.w600,
                    ),
                  ),
                ),
              ],
            ],
          ),
        ),
        if (actions.isNotEmpty)
          Positioned(
            left: 0,
            right: 0,
            bottom: 0,
            child: Container(
              padding: const EdgeInsets.fromLTRB(20, 16, 20, 30),
              decoration: const BoxDecoration(
                color: SokoniColors.surface,
                borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
                boxShadow: [
                  BoxShadow(
                    color: Color(0x0F000000),
                    blurRadius: 30,
                    offset: Offset(0, -10),
                  ),
                ],
              ),
              child: Column(mainAxisSize: MainAxisSize.min, children: actions),
            ),
          ),
      ],
    );
  }

  /// The four steps from the design. Each is done, current, or still to come, based on the order status.
  List<(String, String, _StepState)> _steps(OrderDetail order) {
    const paidStates = {
      'PAID',
      'AWAITING_SHIPMENT',
      'LABEL_CREATED',
      'IN_TRANSIT',
      'OUT_FOR_DELIVERY',
      'DELIVERED',
      'COMPLETED',
    };
    final status = order.status;
    final paid = paidStates.contains(status);
    final shipped = {
      'LABEL_CREATED',
      'IN_TRANSIT',
      'OUT_FOR_DELIVERY',
      'DELIVERED',
      'COMPLETED',
    }.contains(status);
    final inTransit = {'IN_TRANSIT', 'OUT_FOR_DELIVERY'}.contains(status);
    final delivered = status == 'DELIVERED' || status == 'COMPLETED';
    final completed = status == 'COMPLETED';

    _StepState stateOf(bool done, bool current) => done
        ? _StepState.done
        : (current ? _StepState.current : _StepState.todo);

    return [
      (
        paid
            ? 'You paid Sokoni ${formatKobo(order.summary.buyerTotalKobo)}'
            : 'Waiting for payment',
        'Sokoni holds your money. The seller is not paid until the buyer confirms they received the item.',
        stateOf(paid, !paid),
      ),
      (
        shipped
            ? 'Shipped with ${order.courierName ?? 'the courier'}'
            : 'Courier not booked yet',
        order.trackingCode != null
            ? 'Tracking code ${order.trackingCode}'
            : 'The seller books the courier after payment.',
        stateOf(shipped, paid && !shipped),
      ),
      (
        inTransit ? 'In transit' : (delivered ? 'On its way' : 'In transit'),
        order.courierName != null ? 'Collected by ${order.courierName}' : '',
        stateOf(delivered, inTransit),
      ),
      (
        completed ? 'Delivered and confirmed' : 'Delivered and confirmed',
        completed
            ? 'Payment released to the seller.'
            : 'Check the item, then confirm below to release payment.',
        stateOf(completed, delivered && !completed),
      ),
    ];
  }

  List<Widget> _actions(BuildContext context, OrderDetail order) {
    final buttons = <Widget>[];
    void add(Widget widget) {
      if (buttons.isNotEmpty) buttons.add(const SizedBox(height: 8));
      buttons.add(widget);
    }

    if (order.isBuyer) {
      switch (order.status) {
        case 'PENDING_PAYMENT':
          add(
            PrimaryButton(
              label: 'Pay ${formatKobo(order.summary.buyerTotalKobo)}',
              onPressed: () =>
                  context.push('/checkout/${order.summary.listingId}'),
            ),
          );
          add(
            GhostButton(
              label: 'Cancel order',
              onPressed: () => _cancel(context, order),
            ),
          );
          break;
        case 'DELIVERED':
          add(
            PrimaryButton(
              label: 'I receive the item',
              onPressed: () => _release(context, order),
            ),
          );
          add(
            GestureDetector(
              onTap: () => ScaffoldMessenger.of(context).showSnackBar(
                const SnackBar(
                  content: Text('Problem reports are coming soon.'),
                ),
              ),
              child: Padding(
                padding: const EdgeInsets.symmetric(vertical: 8),
                child: Text(
                  'Report a problem',
                  textAlign: TextAlign.center,
                  style: SokoniText.link(),
                ),
              ),
            ),
          );
          break;
        case 'COMPLETED':
          if (order.reviewRating == null) {
            add(
              PrimaryButton(
                label: 'Leave a review',
                onPressed: () => context
                    .push('/orders/${order.id}/review')
                    .then((_) => _refresh()),
              ),
            );
          }
          break;
      }
    } else {
      if (order.status == 'AWAITING_SHIPMENT') {
        add(
          PrimaryButton(
            label: 'Send with courier',
            onPressed: () => context
                .push('/orders/${order.id}/ship')
                .then((_) => _refresh()),
          ),
        );
      }
      if (order.status == 'COMPLETED') {
        add(
          GhostButton(
            label: 'View your balance',
            onPressed: () => context.push('/withdraw'),
          ),
        );
      }
    }
    return buttons;
  }

  Future<void> _cancel(BuildContext context, OrderDetail order) async {
    try {
      await context.api.cancelOrder(order.id);
      _refresh();
    } on ApiException catch (error) {
      if (context.mounted) {
        ScaffoldMessenger.of(
          context,
        ).showSnackBar(SnackBar(content: Text(error.message)));
      }
    }
  }

  Future<void> _release(BuildContext context, OrderDetail order) async {
    final released = await showReleasePaymentSheet(context, order);
    if (released == true) _refresh();
  }

  static String _initials(String name) {
    final parts = name
        .trim()
        .split(RegExp(r'\s+'))
        .where((p) => p.isNotEmpty)
        .toList();
    if (parts.isEmpty) return '?';
    return (parts.first[0] + (parts.length > 1 ? parts.last[0] : ''))
        .toUpperCase();
  }
}

enum _StepState { done, current, todo }

/// One timeline step: a green check when done, a moss ring when current, a grey ring when still to come.
class _StepRow extends StatelessWidget {
  const _StepRow({required this.step});

  final (String, String, _StepState) step;

  @override
  Widget build(BuildContext context) {
    final (title, subtitle, state) = step;
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        _Dot(state: state),
        const SizedBox(width: 14),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                title,
                style: SokoniText.body(
                  size: 15,
                  weight: FontWeight.w600,
                  color: state == _StepState.todo
                      ? SokoniColors.muted
                      : SokoniColors.ink,
                ),
              ),
              if (subtitle.isNotEmpty)
                Text(subtitle, style: SokoniText.small()),
            ],
          ),
        ),
      ],
    );
  }
}

class _Dot extends StatelessWidget {
  const _Dot({required this.state});

  final _StepState state;

  @override
  Widget build(BuildContext context) {
    switch (state) {
      case _StepState.done:
        return Container(
          width: 26,
          height: 26,
          decoration: const BoxDecoration(
            color: Color(0xFF7DB52E),
            shape: BoxShape.circle,
          ),
          child: const Icon(LucideIcons.check, size: 16, color: Colors.white),
        );
      case _StepState.current:
        return Container(
          width: 26,
          height: 26,
          alignment: Alignment.center,
          decoration: BoxDecoration(
            color: SokoniColors.surface,
            shape: BoxShape.circle,
            border: Border.all(color: SokoniColors.moss, width: 2),
          ),
          child: Container(
            width: 8,
            height: 8,
            decoration: const BoxDecoration(
              color: SokoniColors.moss,
              shape: BoxShape.circle,
            ),
          ),
        );
      case _StepState.todo:
        return Container(
          width: 26,
          height: 26,
          decoration: BoxDecoration(
            color: SokoniColors.surface,
            shape: BoxShape.circle,
            border: Border.all(color: const Color(0xFFC9CEC5), width: 2),
          ),
        );
    }
  }
}
