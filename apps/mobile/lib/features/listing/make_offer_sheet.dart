import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../app/theme.dart';
import '../../core/api_client.dart';
import '../../core/api_context.dart';
import '../../data/models.dart';
import '../../shared/format.dart';
import '../../shared/widgets.dart';

/// Make an offer, as in the design: a sheet over the listing photo with quick amounts and the offer total.
Future<Offer?> showMakeOfferSheet(BuildContext context, Listing listing) {
  return showModalBottomSheet<Offer>(
    context: context,
    isScrollControlled: true,
    backgroundColor: Colors.transparent,
    barrierColor: const Color(0x7316201C),
    builder: (sheetContext) {
      final height = MediaQuery.sizeOf(sheetContext).height - 56;
      return Padding(
        padding: EdgeInsets.only(
          bottom: MediaQuery.viewInsetsOf(sheetContext).bottom,
        ),
        child: Container(
          height: height,
          padding: const EdgeInsets.fromLTRB(20, 12, 20, 28),
          decoration: const BoxDecoration(
            color: SokoniColors.surface,
            borderRadius: BorderRadius.vertical(top: Radius.circular(28)),
          ),
          child: _MakeOfferForm(listing: listing),
        ),
      );
    },
  );
}

class _MakeOfferForm extends StatefulWidget {
  const _MakeOfferForm({required this.listing});

  final Listing listing;

  @override
  State<_MakeOfferForm> createState() => _MakeOfferFormState();
}

class _MakeOfferFormState extends State<_MakeOfferForm> {
  late final List<int> _options = _presets(widget.listing.priceKobo ~/ 100);
  late int _selected = _options[2];
  bool _busy = false;
  String? _error;

  /// Four amounts under the list price, rounded to ₦10,000, matching the design's 1.65m, 1.70m, 1.78m, 1.80m pattern.
  static List<int> _presets(int listedNaira) {
    final rounded = [
      0.89,
      0.92,
      0.96,
      0.97,
    ].map((f) => (listedNaira * f / 10000).round() * 10000).toList();
    return rounded;
  }

  String _short(int naira) => '₦${(naira / 1000000).toStringAsFixed(2)}m';

  Future<void> _submit() async {
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final offer = await context.api.makeOffer(
        widget.listing.id,
        _selected * 100,
      );
      if (mounted) Navigator.of(context).pop(offer);
    } on ApiException catch (error) {
      if (mounted) setState(() => _error = error.message);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Center(
          child: Container(
            width: 40,
            height: 5,
            decoration: BoxDecoration(
              color: SokoniColors.outline,
              borderRadius: BorderRadius.circular(3),
            ),
          ),
        ),
        const SizedBox(height: 16),
        Row(
          children: [
            Expanded(child: Text('Make an offer', style: SokoniText.h2())),
            GestureDetector(
              onTap: () => Navigator.of(context).pop(),
              child: Container(
                width: 36,
                height: 36,
                alignment: Alignment.center,
                decoration: const BoxDecoration(
                  color: Color(0xFFF0F2EE),
                  shape: BoxShape.circle,
                ),
                child: const Icon(LucideIcons.x, size: 18),
              ),
            ),
          ],
        ),
        const SizedBox(height: 6),
        Text(
          '${widget.listing.title} · listed at ${formatKobo(widget.listing.priceKobo)}',
          style: SokoniText.small().copyWith(fontSize: 14),
        ),
        const SizedBox(height: 18),
        Container(
          padding: const EdgeInsets.all(18),
          decoration: BoxDecoration(
            color: SokoniColors.background,
            borderRadius: BorderRadius.circular(20),
          ),
          child: Column(
            children: [
              Text(
                'YOUR OFFER',
                style: SokoniText.body(
                  size: 12,
                  color: SokoniColors.muted,
                  weight: FontWeight.w600,
                ),
              ),
              const SizedBox(height: 6),
              Text(
                formatNaira(_selected),
                style: SokoniText.body(
                  size: 44,
                  weight: FontWeight.w500,
                ).copyWith(letterSpacing: -0.88),
              ),
            ],
          ),
        ),
        const SizedBox(height: 14),
        Row(
          children: [
            for (var i = 0; i < _options.length; i++) ...[
              if (i > 0) const SizedBox(width: 8),
              Expanded(
                child: GestureDetector(
                  onTap: () => setState(() => _selected = _options[i]),
                  child: Container(
                    height: 48,
                    alignment: Alignment.center,
                    decoration: BoxDecoration(
                      color: _selected == _options[i]
                          ? SokoniColors.forest
                          : SokoniColors.surface,
                      borderRadius: BorderRadius.circular(14),
                      border: Border.all(
                        color: _selected == _options[i]
                            ? SokoniColors.forest
                            : SokoniColors.outline,
                      ),
                    ),
                    child: Text(
                      _short(_options[i]),
                      style: SokoniText.body(
                        size: 15,
                        color: _selected == _options[i]
                            ? SokoniColors.lime
                            : SokoniColors.ink,
                        weight: FontWeight.w600,
                      ),
                    ),
                  ),
                ),
              ),
            ],
          ],
        ),
        const SizedBox(height: 18),
        Row(
          children: [
            const Icon(LucideIcons.clock, size: 18, color: SokoniColors.body),
            const SizedBox(width: 10),
            Expanded(
              child: Text(
                'Free to send. You pay only if ${widget.listing.sellerName.split(' ').first} accepts.',
                style: SokoniText.body(size: 13, color: SokoniColors.body),
              ),
            ),
          ],
        ),
        if (_error != null) ...[
          const SizedBox(height: 10),
          Text(_error!, style: SokoniText.small(color: SokoniColors.danger)),
        ],
        const Spacer(),
        PrimaryButton(
          label: _busy ? 'Sending…' : 'Send offer',
          onPressed: _busy ? null : _submit,
        ),
      ],
    );
  }
}
