import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:go_router/go_router.dart';

import '../../app/theme.dart';
import '../../core/api_context.dart';
import '../../core/async_view.dart';
import '../../data/models.dart';
import '../../shared/format.dart';
import '../../shared/listing_photo.dart';
import '../../shared/widgets.dart';
import 'order_status.dart';

/// Orders, as in the design: a Buying and Selling switch, a search field, and order cards with status pills.
class OrdersScreen extends StatefulWidget {
  const OrdersScreen({super.key});

  @override
  State<OrdersScreen> createState() => _OrdersScreenState();
}

class _OrdersScreenState extends State<OrdersScreen> {
  bool _asBuyer = true;
  bool _searching = false;
  String _query = '';

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: SafeArea(
        bottom: false,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(20, 12, 20, 0),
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
                  Expanded(
                    child: Text('Orders', style: SokoniText.h2(size: 28)),
                  ),
                  IconCircleButton(
                    icon: _searching ? LucideIcons.x : LucideIcons.search,
                    semanticLabel: _searching
                        ? 'Close search'
                        : 'Search orders',
                    onTap: () => setState(() {
                      _searching = !_searching;
                      if (!_searching) _query = '';
                    }),
                  ),
                ],
              ),
              if (_searching) ...[
                const SizedBox(height: 12),
                TextField(
                  autofocus: true,
                  onChanged: (value) =>
                      setState(() => _query = value.trim().toLowerCase()),
                  style: SokoniText.body(size: 15),
                  decoration: InputDecoration(
                    hintText: 'Search by item or person',
                    filled: true,
                    fillColor: SokoniColors.surface,
                    prefixIcon: const Icon(
                      LucideIcons.search,
                      color: SokoniColors.muted,
                    ),
                    border: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(999),
                      borderSide: BorderSide.none,
                    ),
                    contentPadding: const EdgeInsets.symmetric(vertical: 12),
                  ),
                ),
              ],
              const SizedBox(height: 18),
              _Segmented(
                left: 'Buying',
                right: 'Selling',
                leftSelected: _asBuyer,
                onChanged: (buying) => setState(() => _asBuyer = buying),
              ),
              const SizedBox(height: 18),
              Expanded(
                child: AsyncView<List<OrderSummary>>(
                  key: ValueKey(_asBuyer),
                  load: () => context.api.orders(asBuyer: _asBuyer),
                  empty: (context) => Center(
                    child: Text(
                      _asBuyer
                          ? 'You have not bought anything yet.'
                          : 'Nothing sold yet. Your sales appear here.',
                      style: SokoniText.small(),
                    ),
                  ),
                  builder: (context, orders, _) {
                    final shown = _query.isEmpty
                        ? orders
                        : orders
                              .where(
                                (o) =>
                                    o.listingTitle.toLowerCase().contains(
                                      _query,
                                    ) ||
                                    o.counterpartyName.toLowerCase().contains(
                                      _query,
                                    ),
                              )
                              .toList();
                    if (shown.isEmpty) {
                      return Center(
                        child: Text(
                          'No orders match “$_query”.',
                          style: SokoniText.small(),
                        ),
                      );
                    }
                    return ListView.separated(
                      padding: const EdgeInsets.only(bottom: 110),
                      itemCount: shown.length,
                      separatorBuilder: (_, _) => const SizedBox(height: 12),
                      itemBuilder: (context, i) => _OrderCard(
                        order: shown[i],
                        asBuyer: _asBuyer,
                        onTap: () => context.push('/deal/${shown[i].id}'),
                      ),
                    );
                  },
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// The two-option switch from the design: a grey pill with a white selected half.
class _Segmented extends StatelessWidget {
  const _Segmented({
    required this.left,
    required this.right,
    required this.leftSelected,
    required this.onChanged,
  });

  final String left;
  final String right;
  final bool leftSelected;
  final ValueChanged<bool> onChanged;

  @override
  Widget build(BuildContext context) {
    Widget half(String label, bool selected, VoidCallback onTap) => Expanded(
      child: GestureDetector(
        onTap: onTap,
        child: Container(
          height: 40,
          alignment: Alignment.center,
          decoration: BoxDecoration(
            color: selected ? SokoniColors.surface : Colors.transparent,
            borderRadius: BorderRadius.circular(999),
          ),
          child: Text(
            label,
            style: SokoniText.body(
              size: 15,
              weight: selected ? FontWeight.w600 : FontWeight.w400,
              color: selected ? SokoniColors.ink : SokoniColors.body,
            ),
          ),
        ),
      ),
    );
    return Container(
      padding: const EdgeInsets.all(4),
      decoration: BoxDecoration(
        color: SokoniColors.chip,
        borderRadius: BorderRadius.circular(999),
      ),
      child: Row(
        children: [
          half(left, leftSelected, () => onChanged(true)),
          const SizedBox(width: 4),
          half(right, !leftSelected, () => onChanged(false)),
        ],
      ),
    );
  }
}

class _OrderCard extends StatelessWidget {
  const _OrderCard({
    required this.order,
    required this.asBuyer,
    required this.onTap,
  });

  final OrderSummary order;
  final bool asBuyer;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final colours = orderStatusColours(order.status);
    return GestureDetector(
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(
          color: SokoniColors.surface,
          borderRadius: BorderRadius.circular(20),
        ),
        child: Row(
          children: [
            SizedBox(
              width: 58,
              height: 58,
              child: ListingPhoto(
                url: order.listingImageUrl,
                height: 58,
                radius: 14,
              ),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    order.listingTitle,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: SokoniText.body(size: 15, weight: FontWeight.w600),
                  ),
                  const SizedBox(height: 2),
                  Text(
                    '${asBuyer ? 'From' : 'To'} ${order.counterpartyName} · ${formatKobo(order.amountKobo)}',
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: SokoniText.small(),
                  ),
                  const SizedBox(height: 8),
                  Align(
                    alignment: Alignment.centerLeft,
                    child: StatusPill(
                      text: orderStatusLabel(order.status, isBuyer: asBuyer),
                      background: colours.background,
                      foreground: colours.foreground,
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
