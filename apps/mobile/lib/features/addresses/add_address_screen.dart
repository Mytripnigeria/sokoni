import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:go_router/go_router.dart';

import '../../app/theme.dart';
import '../../core/api_client.dart';
import '../../core/api_context.dart';
import '../../data/models.dart';
import '../../shared/form_widgets.dart';
import '../../shared/widgets.dart';

/// Adds or edits a delivery address, as in the design. Pops with the saved [Address] so the caller can select it.
class AddAddressScreen extends StatefulWidget {
  const AddAddressScreen({super.key, this.existing});

  /// When set, the form edits this address instead of creating one.
  final Address? existing;

  @override
  State<AddAddressScreen> createState() => _AddAddressScreenState();
}

class _AddAddressScreenState extends State<AddAddressScreen> {
  late final _name = TextEditingController(
    text: widget.existing?.fullName ?? '',
  );
  late final _phone = TextEditingController(text: widget.existing?.phone ?? '');
  late final _street = TextEditingController(
    text: widget.existing?.street ?? '',
  );
  late final _landmark = TextEditingController(
    text: widget.existing?.landmark ?? '',
  );
  late final _lga = TextEditingController(text: widget.existing?.lga ?? '');
  late final _city = TextEditingController(text: widget.existing?.city ?? '');
  late final _state = TextEditingController(
    text: widget.existing?.state ?? 'Lagos',
  );
  late bool _isDefault = widget.existing?.isDefault ?? true;
  bool _busy = false;
  String? _error;

  bool get _editing => widget.existing != null;

  @override
  void dispose() {
    for (final c in [_name, _phone, _street, _landmark, _lga, _city, _state]) {
      c.dispose();
    }
    super.dispose();
  }

  Future<void> _save() async {
    final body = <String, Object?>{
      'fullName': _name.text.trim(),
      'phone': _phone.text.trim(),
      'street': _street.text.trim(),
      'landmark': _landmark.text.trim(),
      'lga': _lga.text.trim(),
      'city': _city.text.trim(),
      'state': _state.text.trim(),
      'isDefault': _isDefault,
    };
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final api = context.api;
      final address = _editing
          ? await api.updateAddress(widget.existing!.id, body)
          : await api.addAddress({
              ...body,
              'label': _isDefault ? 'Home' : 'Other',
              if (_landmark.text.trim().isEmpty) 'landmark': null,
            });
      if (mounted) Navigator.of(context).pop<Address>(address);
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
        child: Padding(
          padding: const EdgeInsets.fromLTRB(20, 56, 20, 0),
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
                        : context.go('/addresses'),
                  ),
                  const SizedBox(width: 14),
                  Text(
                    _editing ? 'Edit address' : 'New address',
                    style: SokoniText.title(size: 24),
                  ),
                ],
              ),
              const SizedBox(height: 18),
              Expanded(
                child: ListView(
                  padding: EdgeInsets.zero,
                  children: [
                    SokoniTextField(controller: _name, label: 'Full name'),
                    const SizedBox(height: 18),
                    SokoniTextField(
                      controller: _phone,
                      label: 'Phone number',
                      keyboardType: TextInputType.phone,
                    ),
                    const SizedBox(height: 4),
                    Text(
                      "We'll call you if the courier can't reach you.",
                      style: SokoniText.small().copyWith(fontSize: 12),
                    ),
                    const SizedBox(height: 18),
                    SokoniTextField(
                      controller: _street,
                      label: 'Street address',
                    ),
                    const SizedBox(height: 18),
                    SokoniTextField(
                      controller: _landmark,
                      label: 'Landmark (optional)',
                    ),
                    const SizedBox(height: 18),
                    Row(
                      children: [
                        Expanded(
                          child: SokoniTextField(
                            controller: _state,
                            label: 'State',
                          ),
                        ),
                        const SizedBox(width: 12),
                        Expanded(
                          child: SokoniTextField(
                            controller: _lga,
                            label: 'LGA',
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 18),
                    SokoniTextField(controller: _city, label: 'City or area'),
                    const SizedBox(height: 18),
                    SokoniCard(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 16,
                        vertical: 14,
                      ),
                      radius: 22,
                      child: Row(
                        children: [
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  'Set as default address',
                                  style: SokoniText.body(
                                    size: 15,
                                    weight: FontWeight.w600,
                                  ),
                                ),
                                Text(
                                  'Selected automatically at checkout',
                                  style: SokoniText.small(),
                                ),
                              ],
                            ),
                          ),
                          Switch(
                            value: _isDefault,
                            onChanged: (v) => setState(() => _isDefault = v),
                            activeThumbColor: SokoniColors.surface,
                            activeTrackColor: SokoniColors.moss,
                            inactiveThumbColor: SokoniColors.surface,
                            inactiveTrackColor: SokoniColors.outline,
                          ),
                        ],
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
              Padding(
                padding: const EdgeInsets.only(top: 12, bottom: 40),
                child: PrimaryButton(
                  label: _busy ? 'Saving…' : 'Save address',
                  onPressed: _busy ? null : _save,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
