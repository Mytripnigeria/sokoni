import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:go_router/go_router.dart';
import 'package:provider/provider.dart';

import '../../app/theme.dart';
import '../../core/api_client.dart';
import '../../core/api_context.dart';
import '../../data/models.dart';
import '../../shared/form_widgets.dart';
import '../../shared/widgets.dart';
import 'sell_draft.dart';
import 'sell_scaffold.dart';

/// Step 4: the pickup address, parcel size and weight, as in the design. Also sets the shop name on first use.
class SellDeliveryScreen extends StatefulWidget {
  const SellDeliveryScreen({super.key});

  @override
  State<SellDeliveryScreen> createState() => _SellDeliveryScreenState();
}

class _SellDeliveryScreenState extends State<SellDeliveryScreen> {
  late Future<(List<Address>, Me)> _loading;
  final _shop = TextEditingController();
  bool _saving = false;
  bool _choosing = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    _loading = _load();
  }

  Future<(List<Address>, Me)> _load() async {
    final api = context.api;
    final draft = context.read<SellDraft>();
    final addresses = await api.addresses();
    final me = await api.me();
    draft.pickup ??=
        addresses.where((a) => a.id == me.pickupAddressId).firstOrNull ??
        addresses.where((a) => a.isDefault).firstOrNull;
    _shop.text = me.shopName ?? '';
    return (addresses, me);
  }

  @override
  void dispose() {
    _shop.dispose();
    super.dispose();
  }

  Future<void> _continue(Me me) async {
    final draft = context.read<SellDraft>();
    final pickup = draft.pickup;
    final shop = _shop.text.trim();
    if (pickup == null) {
      setState(() => _error = 'Choose a pickup address');
      return;
    }
    if (me.shopName == null && shop.length < 2) {
      setState(() => _error = 'Enter a shop name');
      return;
    }
    final api = context.api;
    final session = context.session;
    setState(() {
      _saving = true;
      _error = null;
    });
    try {
      if (me.shopName == null || me.pickupAddressId != pickup.id) {
        await api.saveSellerProfile(
          shopName: me.shopName ?? shop,
          pickupAddressId: pickup.id,
        );
        await session.refreshMe();
      }
      if (mounted) context.push('/sell/review');
    } on ApiException catch (error) {
      if (mounted) setState(() => _error = error.message);
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final draft = context.watch<SellDraft>();
    return FutureBuilder<(List<Address>, Me)>(
      future: _loading,
      builder: (context, snapshot) {
        final ready = snapshot.hasData;
        final addresses = snapshot.data?.$1 ?? const <Address>[];
        final me = snapshot.data?.$2;
        final pickup = draft.pickup;
        return SellScaffold(
          step: 4,
          stepLabel: 'Step 4 of 5 · Delivery',
          footer: PrimaryButton(
            label: _saving ? 'Saving…' : 'Continue',
            onPressed: (!ready || _saving) ? null : () => _continue(me!),
          ),
          children: [
            if (!ready && !snapshot.hasError)
              const Padding(
                padding: EdgeInsets.symmetric(vertical: 40),
                child: Center(
                  child: CircularProgressIndicator(color: SokoniColors.moss),
                ),
              )
            else if (snapshot.hasError)
              Text(
                'Could not load your addresses. ${snapshot.error}',
                style: SokoniText.small(color: SokoniColors.danger),
              )
            else ...[
              Text(
                'How will it be delivered?',
                style: SokoniText.title(size: 26),
              ),
              const SizedBox(height: 18),
              if (me!.shopName == null) ...[
                SokoniTextField(
                  controller: _shop,
                  label: 'Shop name',
                  hint: 'e.g. Ada Thrift',
                ),
                const SizedBox(height: 16),
              ],
              SokoniCard(
                padding: const EdgeInsets.all(16),
                radius: 20,
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Icon(
                      LucideIcons.mapPin,
                      size: 22,
                      color: SokoniColors.moss,
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            'Pickup address',
                            style: SokoniText.body(
                              size: 15,
                              weight: FontWeight.w600,
                            ),
                          ),
                          const SizedBox(height: 2),
                          Text(
                            pickup?.line ?? 'Choose an address below',
                            style: SokoniText.small(),
                          ),
                        ],
                      ),
                    ),
                    GestureDetector(
                      onTap: () => setState(() => _choosing = !_choosing),
                      child: Text(
                        _choosing ? 'Done' : 'Edit',
                        style: SokoniText.link(),
                      ),
                    ),
                  ],
                ),
              ),
              if (_choosing) ...[
                const SizedBox(height: 10),
                for (final address in addresses)
                  Padding(
                    padding: const EdgeInsets.only(bottom: 8),
                    child: SelectableOptionRow(
                      selected: pickup?.id == address.id,
                      onTap: () => setState(() {
                        context.read<SellDraft>().update(
                          (d) => d.pickup = address,
                        );
                        _choosing = false;
                      }),
                      title: address.label,
                      subtitle: address.line,
                    ),
                  ),
                GhostButton(
                  label: addresses.isEmpty
                      ? 'Add a pickup address'
                      : 'Add another address',
                  onPressed: () async {
                    final added = await context.push<Address>('/addresses/new');
                    if (added == null || !context.mounted) return;
                    context.read<SellDraft>().update((d) => d.pickup = added);
                    setState(() => _loading = _load());
                  },
                ),
              ],
              const SizedBox(height: 18),
              const FieldLabel('Parcel size'),
              const SizedBox(height: 8),
              Row(
                children: [
                  for (final (value, label) in const [
                    ('SMALL', 'Small'),
                    ('MEDIUM', 'Medium'),
                    ('LARGE', 'Large'),
                  ]) ...[
                    if (value != 'SMALL') const SizedBox(width: 8),
                    Expanded(
                      child: SokoniChip(
                        label: label,
                        selected: draft.parcelSize == value,
                        onTap: () => context.read<SellDraft>().update(
                          (d) => d.parcelSize = value,
                        ),
                        height: 40,
                      ),
                    ),
                  ],
                ],
              ),
              const SizedBox(height: 16),
              Container(
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(
                  color: SokoniColors.mint,
                  borderRadius: BorderRadius.circular(20),
                ),
                child: Text(
                  'Buyers choose a delivery option at checkout, fulfilled by Sokoni. A courier collects the item from your pickup address. The buyer pays the delivery fee.',
                  style: SokoniText.body(
                    size: 14,
                    color: SokoniColors.forest,
                  ).copyWith(height: 1.5),
                ),
              ),
            ],
            if (_error != null) ...[
              const SizedBox(height: 12),
              Text(
                _error!,
                style: SokoniText.small(color: SokoniColors.danger),
              ),
            ],
          ],
        );
      },
    );
  }
}
