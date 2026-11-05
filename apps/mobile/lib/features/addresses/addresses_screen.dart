import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:go_router/go_router.dart';

import '../../app/theme.dart';
import '../../core/api_client.dart';
import '../../core/api_context.dart';
import '../../core/async_view.dart';
import '../../data/models.dart';
import '../../shared/widgets.dart';

/// Saved addresses, as in the design. Used for deliveries and courier pickups.
class AddressesScreen extends StatefulWidget {
  const AddressesScreen({super.key});

  @override
  State<AddressesScreen> createState() => _AddressesScreenState();
}

class _AddressesScreenState extends State<AddressesScreen> {
  final _reload = ValueNotifier<int>(0);

  @override
  void dispose() {
    _reload.dispose();
    super.dispose();
  }

  void _show(String message) => ScaffoldMessenger.of(
    context,
  ).showSnackBar(SnackBar(content: Text(message)));

  Future<void> _setDefault(Address address) async {
    try {
      await context.api.updateAddress(address.id, {'isDefault': true});
      _reload.value++;
    } on ApiException catch (error) {
      _show(error.message);
    }
  }

  Future<void> _remove(Address address) async {
    try {
      await context.api.deleteAddress(address.id);
      _reload.value++;
    } on ApiException catch (error) {
      _show(error.message);
    }
  }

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
                        : context.go('/account'),
                  ),
                  const SizedBox(width: 14),
                  Text('Addresses', style: SokoniText.title(size: 24)),
                ],
              ),
              const SizedBox(height: 16),
              Text(
                'Used for deliveries and courier pickups. Your default address is selected at checkout.',
                style: SokoniText.small(),
              ),
              const SizedBox(height: 12),
              Expanded(
                child: ValueListenableBuilder<int>(
                  valueListenable: _reload,
                  builder: (context, _, _) => AsyncView<List<Address>>(
                    key: ValueKey(_reload.value),
                    load: () => context.api.addresses(),
                    empty: (context) => Center(
                      child: Text(
                        'No addresses yet. Add one to get delivery prices.',
                        textAlign: TextAlign.center,
                        style: SokoniText.small(),
                      ),
                    ),
                    builder: (context, addresses, _) => ListView(
                      padding: const EdgeInsets.only(bottom: 110),
                      children: [
                        for (final address in addresses) ...[
                          _AddressCard(
                            address: address,
                            onEdit: () async {
                              final saved = await context.push<Address>(
                                '/addresses/${address.id}/edit',
                                extra: address,
                              );
                              if (saved != null) _reload.value++;
                            },
                            onSetDefault: address.isDefault
                                ? null
                                : () => _setDefault(address),
                            onRemove: () => _remove(address),
                          ),
                          const SizedBox(height: 12),
                        ],
                      ],
                    ),
                  ),
                ),
              ),
              Padding(
                padding: const EdgeInsets.only(bottom: 40),
                child: PrimaryButton(
                  label: '+  Add new address',
                  onPressed: () async {
                    final added = await context.push<Address>('/addresses/new');
                    if (added != null) _reload.value++;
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

class _AddressCard extends StatelessWidget {
  const _AddressCard({
    required this.address,
    required this.onEdit,
    required this.onSetDefault,
    required this.onRemove,
  });

  final Address address;
  final VoidCallback onEdit;
  final VoidCallback? onSetDefault;
  final VoidCallback onRemove;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: SokoniColors.surface,
        borderRadius: BorderRadius.circular(22),
        border: address.isDefault
            ? Border.all(color: const Color(0xFFCFE3B8))
            : null,
      ),
      child: Column(
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Container(
                width: 44,
                height: 44,
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  color: address.isDefault
                      ? SokoniColors.forest
                      : SokoniColors.mint,
                  borderRadius: BorderRadius.circular(14),
                ),
                child: Icon(
                  LucideIcons.mapPin,
                  size: 22,
                  color: address.isDefault
                      ? SokoniColors.lime
                      : SokoniColors.moss,
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Text(address.label, style: SokoniText.h3()),
                        if (address.isDefault) ...[
                          const SizedBox(width: 8),
                          StatusPill(
                            text: 'Default',
                            background: SokoniColors.mint,
                            foreground: SokoniColors.moss,
                          ),
                        ],
                      ],
                    ),
                    const SizedBox(height: 6),
                    Text(address.fullName, style: SokoniText.body(size: 14)),
                    Text(address.line, style: SokoniText.small()),
                    Text(address.phone, style: SokoniText.small()),
                  ],
                ),
              ),
            ],
          ),
          const Padding(
            padding: EdgeInsets.symmetric(vertical: 12),
            child: Divider(height: 1, color: SokoniColors.line),
          ),
          Row(
            children: [
              if (onSetDefault != null)
                GestureDetector(
                  onTap: onSetDefault,
                  child: Text('Set as default', style: SokoniText.link()),
                ),
              const Spacer(),
              GestureDetector(
                onTap: onEdit,
                child: Text('Edit', style: SokoniText.link()),
              ),
              const SizedBox(width: 20),
              GestureDetector(
                onTap: onRemove,
                child: Text(
                  'Remove',
                  style: SokoniText.link().copyWith(color: SokoniColors.danger),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}
