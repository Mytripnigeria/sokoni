import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:provider/provider.dart';

import '../../app/theme.dart';
import '../../data/design_samples.dart';
import '../../shared/form_widgets.dart';
import '../../shared/format.dart';
import '../../shared/widgets.dart';
import 'sell_draft.dart';
import 'sell_scaffold.dart';

/// Step 3: asking price, offer settings and packed weight, as in the design.
class SellPriceScreen extends StatefulWidget {
  const SellPriceScreen({super.key});

  @override
  State<SellPriceScreen> createState() => _SellPriceScreenState();
}

class _SellPriceScreenState extends State<SellPriceScreen> {
  late final SellDraft _draft = context.read<SellDraft>();
  late final _price = TextEditingController(
    text: _draft.priceNaira == 0 ? '' : _draft.priceNaira.toString(),
  );
  late final _weight = TextEditingController(
    text: _draft.weightGrams == 0 ? '' : _draft.weightGrams.toString(),
  );
  late final _autoDecline = TextEditingController(
    text: _draft.autoDeclineNaira.toString(),
  );
  String? _error;

  @override
  void dispose() {
    _price.dispose();
    _weight.dispose();
    _autoDecline.dispose();
    super.dispose();
  }

  void _continue() {
    final naira = int.tryParse(_price.text.replaceAll(',', '').trim()) ?? 0;
    final grams = int.tryParse(_weight.text.trim()) ?? 0;
    final autoDecline =
        int.tryParse(_autoDecline.text.replaceAll(',', '').trim()) ??
        sampleAutoDeclineNaira;
    if (naira < 100) {
      setState(() => _error = 'Set a price of at least ₦100');
      return;
    }
    if (grams < 1) {
      setState(() => _error = 'Enter the packed weight in grams');
      return;
    }
    _draft.update((d) {
      d.priceNaira = naira;
      d.weightGrams = grams;
      d.autoDeclineNaira = autoDecline;
    });
    context.push('/sell/delivery');
  }

  @override
  Widget build(BuildContext context) {
    final naira = int.tryParse(_price.text.replaceAll(',', '').trim()) ?? 0;
    final draft = context.watch<SellDraft>();
    return SellScaffold(
      step: 3,
      stepLabel: 'Step 3 of 5 · Price',
      footer: PrimaryButton(label: 'Continue', onPressed: _continue),
      children: [
        Text('Set your price', style: SokoniText.title(size: 26)),
        const SizedBox(height: 6),
        Text(
          'Buyers see this price. You can still accept a lower offer.',
          style: SokoniText.small(),
        ),
        const SizedBox(height: 16),
        SokoniCard(
          padding: const EdgeInsets.all(18),
          radius: 22,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                'YOUR PRICE',
                style: SokoniText.body(
                  size: 12,
                  color: SokoniColors.muted,
                  weight: FontWeight.w600,
                ),
              ),
              TextField(
                controller: _price,
                keyboardType: TextInputType.number,
                onChanged: (_) => setState(() {}),
                style: SokoniText.body(
                  size: 44,
                  weight: FontWeight.w500,
                ).copyWith(letterSpacing: -0.88),
                decoration: InputDecoration(
                  isDense: true,
                  border: InputBorder.none,
                  prefixText: '₦',
                  prefixStyle: SokoniText.body(
                    size: 44,
                    weight: FontWeight.w500,
                  ),
                  hintText: '0',
                ),
              ),
              const SizedBox(height: 4),
              Text(
                'Suggested price: $sampleSuggestedPriceRange',
                style: SokoniText.body(
                  size: 13,
                  color: SokoniColors.moss,
                  weight: FontWeight.w600,
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 16),
        SokoniCard(
          padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 16),
          radius: 22,
          child: Row(
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Accept offers',
                      style: SokoniText.body(size: 15, weight: FontWeight.w600),
                    ),
                    Text(
                      'You can accept, counter or decline',
                      style: SokoniText.small(),
                    ),
                  ],
                ),
              ),
              Switch(
                value: draft.acceptOffers,
                onChanged: (v) =>
                    context.read<SellDraft>().update((d) => d.acceptOffers = v),
                activeThumbColor: SokoniColors.surface,
                activeTrackColor: SokoniColors.moss,
                inactiveThumbColor: SokoniColors.surface,
                inactiveTrackColor: SokoniColors.outline,
              ),
            ],
          ),
        ),
        const SizedBox(height: 16),
        SokoniCard(
          padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 16),
          radius: 22,
          child: Row(
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Auto-decline below',
                      style: SokoniText.body(size: 15, weight: FontWeight.w600),
                    ),
                    Text(
                      'Skip offers that are too low',
                      style: SokoniText.small(),
                    ),
                  ],
                ),
              ),
              SizedBox(
                width: 130,
                child: TextField(
                  controller: _autoDecline,
                  keyboardType: TextInputType.number,
                  textAlign: TextAlign.right,
                  style: SokoniText.body(size: 16, weight: FontWeight.w600),
                  decoration: const InputDecoration(
                    isDense: true,
                    border: InputBorder.none,
                    prefixText: '₦',
                  ),
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 16),
        SokoniTextField(
          controller: _weight,
          label: 'Packed weight (grams)',
          keyboardType: TextInputType.number,
        ),
        const SizedBox(height: 16),
        Text(
          naira > 0
              ? 'Sokoni keeps a 3% seller fee: you receive ${formatNaira(naira - naira * 3 ~/ 100)} from ${formatNaira(naira)}.'
              : 'Sokoni keeps a 3% seller fee on the agreed price. You are paid after the buyer confirms delivery.',
          style: SokoniText.small(),
        ),
        if (_error != null) ...[
          const SizedBox(height: 12),
          Text(_error!, style: SokoniText.small(color: SokoniColors.danger)),
        ],
      ],
    );
  }
}
