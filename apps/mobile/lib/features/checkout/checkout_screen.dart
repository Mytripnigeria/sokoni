import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:go_router/go_router.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../app/theme.dart';
import '../../core/api_client.dart';
import '../../core/api_context.dart';
import '../../data/design_samples.dart';
import '../../data/models.dart';
import '../../shared/form_widgets.dart';
import '../../shared/format.dart';
import '../../shared/widgets.dart';

/// Checkout, as in the design: order summary, delivery address, courier options and the Flutterwave payment step.
class CheckoutScreen extends StatefulWidget {
  const CheckoutScreen({super.key, required this.listingId, this.offerId});

  final String listingId;
  final String? offerId;

  @override
  State<CheckoutScreen> createState() => _CheckoutScreenState();
}

class _CheckoutScreenState extends State<CheckoutScreen> {
  Listing? _listing;
  OrderDetail? _order;
  List<Address> _addresses = const [];
  Address? _address;
  List<ShippingOption> _quotes = const [];
  ShippingOption? _quote;
  bool _loading = true;
  bool _pricing = false;
  bool _paying = false;
  bool _changingAddress = false;
  int _paymentMethod = 0;
  String? _error;

  @override
  void initState() {
    super.initState();
    _start();
  }

  Future<void> _start() async {
    try {
      final api = context.api;
      final listing = await api.listing(widget.listingId);
      final order = await api.createOrder(
        listingId: widget.listingId,
        offerId: widget.offerId,
      );
      final addresses = await api.addresses();
      final initial =
          addresses.where((a) => a.isDefault).firstOrNull ??
          addresses.firstOrNull;
      if (!mounted) return;
      setState(() {
        _listing = listing;
        _order = order;
        _addresses = addresses;
        _address = initial;
        _loading = false;
      });
      if (initial != null) await _loadQuotes(initial);
    } on ApiException catch (error) {
      if (mounted) {
        setState(() {
          _error = error.message;
          _loading = false;
        });
      }
    }
  }

  Future<void> _loadQuotes(Address address) async {
    final order = _order;
    if (order == null) return;
    setState(() {
      _address = address;
      _changingAddress = false;
      _pricing = true;
      _error = null;
    });
    try {
      final api = context.api;
      final quotes = await api.shippingQuotes(
        listingId: widget.listingId,
        addressId: address.id,
      );
      if (quotes.isEmpty) {
        throw const ApiException(422, 'No couriers deliver there yet.');
      }
      final cheapest = quotes.reduce((a, b) => a.feeKobo <= b.feeKobo ? a : b);
      final priced = await api.setDelivery(order.id, cheapest.quoteId);
      if (!mounted) return;
      setState(() {
        _quotes = quotes;
        _quote = cheapest;
        _order = priced;
      });
    } on ApiException catch (error) {
      if (mounted) setState(() => _error = error.message);
    } finally {
      if (mounted) setState(() => _pricing = false);
    }
  }

  Future<void> _chooseQuote(ShippingOption quote) async {
    final order = _order;
    if (order == null) return;
    setState(() => _pricing = true);
    try {
      final priced = await context.api.setDelivery(order.id, quote.quoteId);
      if (mounted) {
        setState(() {
          _quote = quote;
          _order = priced;
        });
      }
    } on ApiException catch (error) {
      if (mounted) setState(() => _error = error.message);
    } finally {
      if (mounted) setState(() => _pricing = false);
    }
  }

  Future<void> _addAddress() async {
    final added = await context.push<Address>('/addresses/new');
    if (added == null || !mounted) return;
    setState(() => _addresses = [..._addresses, added]);
    await _loadQuotes(added);
  }

  Future<void> _pay() async {
    final order = _order;
    if (order == null || _quote == null) return;
    setState(() {
      _paying = true;
      _error = null;
    });
    try {
      final checkout = await context.api.startPayment(order.id);
      if (!mounted) return;
      if (checkout.isMock) {
        context.push('/orders/${order.id}/pay?tx=${checkout.txRef}&mock=true');
        return;
      }
      final opened = await launchUrl(
        Uri.parse(checkout.paymentLink),
        mode: LaunchMode.inAppBrowserView,
      );
      if (!opened) throw StateError('Could not open the payment page');
      if (mounted) context.push('/orders/${order.id}/pay?tx=${checkout.txRef}');
    } on ApiException catch (error) {
      if (mounted) setState(() => _error = error.message);
    } catch (error) {
      if (mounted) setState(() => _error = 'Could not open the payment page.');
    } finally {
      if (mounted) setState(() => _paying = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: SafeArea(
        bottom: false,
        child: _loading
            ? const Center(
                child: CircularProgressIndicator(color: SokoniColors.moss),
              )
            : _content(context),
      ),
    );
  }

  Widget _content(BuildContext context) {
    final listing = _listing;
    final order = _order;
    if (listing == null || order == null) {
      return Padding(
        padding: const EdgeInsets.fromLTRB(20, 56, 20, 20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            IconCircleButton(
              icon: LucideIcons.chevronLeft,
              semanticLabel: 'Back',
              onTap: () => context.pop(),
            ),
            const SizedBox(height: 24),
            Text(
              _error ?? 'Checkout is not available right now.',
              style: SokoniText.body(),
            ),
          ],
        ),
      );
    }

    final total = order.summary.buyerTotalKobo;
    final screenBottom = MediaQuery.paddingOf(context).bottom;
    return Stack(
      children: [
        Positioned(
          left: 20,
          right: 20,
          top: 0,
          child: Padding(
            padding: const EdgeInsets.only(top: 12),
            child: Row(
              children: [
                IconCircleButton(
                  icon: LucideIcons.chevronLeft,
                  semanticLabel: 'Back',
                  onTap: () => context.canPop()
                      ? context.pop()
                      : context.go('/listing/${widget.listingId}'),
                ),
                const SizedBox(width: 14),
                Text('Checkout', style: SokoniText.h2(size: 24)),
              ],
            ),
          ),
        ),
        Positioned(
          left: 20,
          right: 20,
          top: 80,
          bottom: 150 + screenBottom,
          child: ListView(
            padding: EdgeInsets.zero,
            children: [
              SokoniCard(
                padding: const EdgeInsets.all(12),
                radius: 20,
                child: Row(
                  children: [
                    SizedBox(
                      width: 52,
                      height: 52,
                      child: _thumb(listing.coverUrl),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            listing.title,
                            style: SokoniText.body(
                              size: 15,
                              weight: FontWeight.w600,
                            ),
                          ),
                          Text(
                            order.itemPriceKobo != listing.priceKobo
                                ? 'You both agreed on ${formatKobo(order.itemPriceKobo)}'
                                : 'Listed at ${formatKobo(order.itemPriceKobo)}',
                            style: SokoniText.small(),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 14),
              SokoniCard(
                child: Column(
                  children: [
                    _Line(
                      label: 'Listed price',
                      value: formatKobo(listing.priceKobo),
                      muted: true,
                    ),
                    _Line(
                      label: 'Accepted price',
                      value: formatKobo(order.itemPriceKobo),
                      muted: true,
                    ),
                    _Line(
                      label: 'Buyer protection (5%)',
                      value: formatKobo(order.buyerProtectionFeeKobo),
                      muted: true,
                    ),
                    _Line(
                      label: 'Delivery',
                      value: _quote == null
                          ? '—'
                          : formatKobo(order.deliveryFeeKobo),
                      muted: true,
                    ),
                    const Divider(height: 20),
                    Row(
                      children: [
                        Expanded(
                          child: Text(
                            'Total',
                            style: SokoniText.body(
                              size: 16,
                              weight: FontWeight.w600,
                            ),
                          ),
                        ),
                        Text(
                          formatKobo(total),
                          style: SokoniText.body(
                            size: 24,
                            color: SokoniColors.forest,
                            weight: FontWeight.w600,
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 14),
              SokoniCard(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Expanded(
                          child: Text('Deliver to', style: SokoniText.h3()),
                        ),
                        if (_addresses.length > 1)
                          GestureDetector(
                            onTap: () => setState(
                              () => _changingAddress = !_changingAddress,
                            ),
                            child: Text(
                              _changingAddress ? 'Done' : 'Change',
                              style: SokoniText.link(),
                            ),
                          ),
                      ],
                    ),
                    const SizedBox(height: 10),
                    if (_address == null)
                      GhostButton(
                        label: 'Add a delivery address',
                        onPressed: _addAddress,
                      )
                    else ...[
                      Text(
                        _address!.fullName,
                        style: SokoniText.body(size: 14),
                      ),
                      const SizedBox(height: 2),
                      Text(_address!.line, style: SokoniText.small()),
                    ],
                    if (_changingAddress)
                      for (final address in _addresses)
                        Padding(
                          padding: const EdgeInsets.only(top: 10),
                          child: SelectableOptionRow(
                            selected: _address?.id == address.id,
                            onTap: () => _loadQuotes(address),
                            title: address.label,
                            subtitle: address.line,
                          ),
                        ),
                  ],
                ),
              ),
              const SizedBox(height: 20),
              Row(
                children: [
                  Expanded(
                    child: Text('Delivery option', style: SokoniText.h3()),
                  ),
                  Text('Via Sokoni fulfilment', style: SokoniText.small()),
                ],
              ),
              const SizedBox(height: 10),
              if (_pricing)
                const Padding(
                  padding: EdgeInsets.symmetric(vertical: 16),
                  child: Center(
                    child: CircularProgressIndicator(color: SokoniColors.moss),
                  ),
                )
              else if (_quotes.isEmpty)
                Text(
                  'Pick an address to see courier prices.',
                  style: SokoniText.small(),
                )
              else
                for (final quote in _quotes)
                  Padding(
                    padding: const EdgeInsets.only(bottom: 8),
                    child: _CourierRow(
                      quote: quote,
                      selected: _quote?.quoteId == quote.quoteId,
                      cheapest:
                          quote.feeKobo ==
                          _quotes
                              .map((q) => q.feeKobo)
                              .reduce((a, b) => a < b ? a : b),
                      onTap: () => _chooseQuote(quote),
                    ),
                  ),
              const SizedBox(height: 20),
              Text('How do you want to pay?', style: SokoniText.h3()),
              const SizedBox(height: 10),
              for (var i = 0; i < checkoutPaymentMethods.length; i++)
                Padding(
                  padding: const EdgeInsets.only(bottom: 8),
                  child: SelectableOptionRow(
                    selected: _paymentMethod == i,
                    onTap: () => setState(() => _paymentMethod = i),
                    title: checkoutPaymentMethods[i].title,
                    subtitle: checkoutPaymentMethods[i].subtitle,
                  ),
                ),
              if (_error != null) ...[
                const SizedBox(height: 12),
                Text(
                  _error!,
                  style: SokoniText.small(color: SokoniColors.danger),
                ),
              ],
            ],
          ),
        ),
        Positioned(
          left: 0,
          right: 0,
          bottom: 0,
          child: Container(
            padding: EdgeInsets.fromLTRB(20, 14, 20, 30 + screenBottom * 0),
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
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Text(
                  'Your money is held by Sokoni until you confirm you received the item.',
                  style: SokoniText.small(),
                ),
                const SizedBox(height: 10),
                PrimaryButton(
                  label: _paying
                      ? 'Opening payment…'
                      : 'Pay ${formatKobo(total)}',
                  onPressed: (_quote == null || _pricing || _paying)
                      ? null
                      : _pay,
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }

  Widget _thumb(String? url) => Container(
    decoration: BoxDecoration(
      color: SokoniColors.photo,
      borderRadius: BorderRadius.circular(12),
    ),
    clipBehavior: Clip.antiAlias,
    child: url == null ? null : Image.network(url, fit: BoxFit.cover),
  );
}

/// Courier row from the design: radio, name, ETA, price, with a "Cheapest" tag where it applies.
class _CourierRow extends StatelessWidget {
  const _CourierRow({
    required this.quote,
    required this.selected,
    required this.cheapest,
    required this.onTap,
  });

  final ShippingOption quote;
  final bool selected;
  final bool cheapest;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: SokoniColors.surface,
      borderRadius: BorderRadius.circular(16),
      child: InkWell(
        borderRadius: BorderRadius.circular(16),
        onTap: onTap,
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(16),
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
                    Text(
                      quote.courierName,
                      style: SokoniText.body(size: 15, weight: FontWeight.w600),
                    ),
                    if (quote.etaText != null)
                      Text(
                        'Arrives in ${quote.etaText}',
                        style: SokoniText.small(),
                      ),
                  ],
                ),
              ),
              Column(
                crossAxisAlignment: CrossAxisAlignment.end,
                children: [
                  Text(
                    formatKobo(quote.feeKobo),
                    style: SokoniText.body(size: 15, weight: FontWeight.w700),
                  ),
                  if (cheapest)
                    Container(
                      margin: const EdgeInsets.only(top: 4),
                      padding: const EdgeInsets.symmetric(horizontal: 8),
                      height: 22,
                      alignment: Alignment.center,
                      decoration: BoxDecoration(
                        color: SokoniColors.mint,
                        borderRadius: BorderRadius.circular(999),
                      ),
                      child: Text(
                        'Cheapest',
                        style: SokoniText.body(
                          size: 11,
                          color: SokoniColors.moss,
                          weight: FontWeight.w600,
                        ),
                      ),
                    ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _Line extends StatelessWidget {
  const _Line({required this.label, required this.value, this.muted = false});

  final String label;
  final String value;
  final bool muted;

  @override
  Widget build(BuildContext context) {
    final color = muted ? SokoniColors.body : SokoniColors.ink;
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 5),
      child: Row(
        children: [
          Expanded(
            child: Text(label, style: SokoniText.body(size: 14, color: color)),
          ),
          Text(value, style: SokoniText.body(size: 14, color: color)),
        ],
      ),
    );
  }
}
