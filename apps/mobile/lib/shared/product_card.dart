import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../app/theme.dart';
import '../data/models.dart';
import 'format.dart';
import 'listing_photo.dart';
import 'widgets.dart';

/// Listing tile for grids and rows. Pass [width] for a fixed-width card in a horizontal list.
class ProductCard extends StatelessWidget {
  const ProductCard({
    super.key,
    required this.listing,
    required this.onTap,
    this.width,
    this.photoHeight = 132,
  });

  final Listing listing;
  final VoidCallback onTap;
  final double? width;
  final double photoHeight;

  @override
  Widget build(BuildContext context) {
    final sold = listing.status == 'RESERVED' || listing.status == 'SOLD';
    return SizedBox(
      width: width,
      child: Material(
        color: SokoniColors.surface,
        borderRadius: BorderRadius.circular(20),
        child: InkWell(
          borderRadius: BorderRadius.circular(20),
          onTap: onTap,
          child: Padding(
            padding: const EdgeInsets.all(10),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Stack(
                  children: [
                    ListingPhoto(
                      url: listing.coverUrl,
                      height: photoHeight,
                      radius: 14,
                    ),
                    if (sold)
                      Positioned(
                        left: 10,
                        top: 10,
                        child: DiscountTag(
                          label: listing.status == 'SOLD' ? 'Sold' : 'Reserved',
                        ),
                      ),
                    if (listing.favourited)
                      const Positioned(right: 8, top: 8, child: _HeartBadge()),
                  ],
                ),
                const SizedBox(height: 12),
                Text(
                  listing.title,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    fontSize: 14,
                    fontWeight: FontWeight.w500,
                  ),
                ),
                const SizedBox(height: 6),
                Text(
                  formatKobo(listing.priceKobo),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    fontSize: 17,
                    fontWeight: FontWeight.w700,
                  ),
                ),
                const SizedBox(height: 6),
                ConditionPill(label: listing.condition),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _HeartBadge extends StatelessWidget {
  const _HeartBadge();

  @override
  Widget build(BuildContext context) {
    return Container(
      width: 34,
      height: 34,
      decoration: const BoxDecoration(
        color: SokoniColors.surface,
        shape: BoxShape.circle,
      ),
      child: const Icon(LucideIcons.heart, size: 18, color: SokoniColors.moss),
    );
  }
}
