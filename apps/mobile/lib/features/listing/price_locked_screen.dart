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

/// Shown when the buyer's offer was accepted. The agreed price is locked in for checkout.
class PriceLockedScreen extends StatelessWidget {
  const PriceLockedScreen({super.key, required this.listingId});

  final String listingId;

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: SafeArea(
        child: AsyncView<(Listing, Offer?)>(
          load: () async {
            final api = context.api;
            final listing = await api.listing(listingId);
            final offers = await api.myOffers();
            final accepted = offers.where(
              (o) => o.listingId == listingId && o.isAccepted && !o.hasOrder,
            );
            return (listing, accepted.isEmpty ? null : accepted.first);
          },
          builder: (context, data, _) {
            final (listing, offer) = data;
            if (offer == null) {
              WidgetsBinding.instance.addPostFrameCallback((_) {
                if (context.mounted) context.go('/checkout/$listingId');
              });
              return const SizedBox.shrink();
            }
            final saved = listing.priceKobo - offer.amountKobo;
            return Stack(
              children: [
                Positioned(
                  left: 20,
                  top: 56,
                  child: IconCircleButton(
                    icon: LucideIcons.x,
                    semanticLabel: 'Close',
                    onTap: () => context.canPop()
                        ? context.pop()
                        : context.go('/listing/$listingId'),
                  ),
                ),
                Positioned(
                  left: 20,
                  right: 20,
                  top: 120,
                  child: Container(
                    padding: const EdgeInsets.fromLTRB(20, 28, 20, 22),
                    decoration: BoxDecoration(
                      color: SokoniColors.surface,
                      borderRadius: BorderRadius.circular(28),
                    ),
                    child: Column(
                      children: [
                        Container(
                          width: 96,
                          height: 96,
                          alignment: Alignment.center,
                          decoration: const BoxDecoration(
                            color: SokoniColors.lime,
                            shape: BoxShape.circle,
                          ),
                          child: const Icon(
                            LucideIcons.lock,
                            size: 34,
                            color: SokoniColors.ink,
                          ),
                        ),
                        const SizedBox(height: 18),
                        Text('Price locked', style: SokoniText.h2(size: 24)),
                        const SizedBox(height: 6),
                        Text(
                          formatKobo(offer.amountKobo),
                          style: SokoniText.body(
                            size: 48,
                            color: SokoniColors.forest,
                            weight: FontWeight.w500,
                          ).copyWith(letterSpacing: -0.96),
                        ),
                        const SizedBox(height: 8),
                        Text(
                          offer.createdAt == null
                              ? 'You agreed with ${listing.sellerName}'
                              : 'You agreed with ${listing.sellerName}, ${formatDate(offer.createdAt!)}',
                          style: SokoniText.small(),
                        ),
                        const SizedBox(height: 4),
                        Text(
                          "This price can't be changed.",
                          style: SokoniText.body(
                            size: 13,
                            weight: FontWeight.w600,
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
                Positioned(
                  left: 20,
                  right: 20,
                  top: 434,
                  child: Container(
                    padding: const EdgeInsets.fromLTRB(18, 16, 18, 16),
                    decoration: BoxDecoration(
                      color: SokoniColors.surface,
                      borderRadius: BorderRadius.circular(22),
                    ),
                    child: Column(
                      children: [
                        Padding(
                          padding: const EdgeInsets.only(bottom: 12),
                          child: Row(
                            children: [
                              SizedBox(
                                width: 52,
                                height: 52,
                                child: ListingPhoto(
                                  url: listing.coverUrl,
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
                                      listing.title,
                                      style: SokoniText.body(
                                        size: 15,
                                        weight: FontWeight.w600,
                                      ),
                                    ),
                                    Text(
                                      'Listed on Sokoni at ${formatKobo(listing.priceKobo)}',
                                      style: SokoniText.small(),
                                    ),
                                  ],
                                ),
                              ),
                            ],
                          ),
                        ),
                        _Row(
                          label: 'Listed price',
                          value: formatKobo(listing.priceKobo),
                          muted: true,
                        ),
                        _Row(
                          label: 'Your accepted price',
                          value: formatKobo(offer.amountKobo),
                          muted: true,
                        ),
                        if (saved > 0)
                          _Row(
                            label: 'You save',
                            value: formatKobo(saved),
                            moss: true,
                          ),
                      ],
                    ),
                  ),
                ),
                Positioned(
                  left: 20,
                  right: 20,
                  bottom: 44,
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      Text(
                        'Payment is held by Sokoni until you confirm you received the item.',
                        style: SokoniText.small(),
                      ),
                      const SizedBox(height: 10),
                      PrimaryButton(
                        label: 'Continue to checkout',
                        onPressed: () => context.push(
                          '/checkout/$listingId?offer=${offer.id}',
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            );
          },
        ),
      ),
    );
  }
}

class _Row extends StatelessWidget {
  const _Row({
    required this.label,
    required this.value,
    this.muted = false,
    this.moss = false,
  });

  final String label;
  final String value;
  final bool muted;
  final bool moss;

  @override
  Widget build(BuildContext context) {
    final color = moss
        ? SokoniColors.moss
        : (muted ? SokoniColors.muted : SokoniColors.ink);
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 4),
      child: Row(
        children: [
          Expanded(
            child: Text(
              label,
              style: SokoniText.body(
                size: 15,
                color: color,
                weight: moss ? FontWeight.w600 : FontWeight.w400,
              ),
            ),
          ),
          Text(
            value,
            style: SokoniText.body(
              size: 15,
              color: color,
              weight: moss ? FontWeight.w600 : FontWeight.w400,
            ),
          ),
        ],
      ),
    );
  }
}
