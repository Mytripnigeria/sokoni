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

/// Listing details, as in the design: description, details list, Safe Pay note and recommendations.
class ListingDetailsScreen extends StatelessWidget {
  const ListingDetailsScreen({super.key, required this.listingId});

  final String listingId;

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: AsyncView<Listing>(
        load: () => context.api.listing(listingId),
        builder: (context, listing, _) => Stack(
          children: [
            Positioned(
              left: 20,
              right: 20,
              top: 56,
              child: Row(
                children: [
                  IconCircleButton(
                    icon: LucideIcons.chevronLeft,
                    semanticLabel: 'Back',
                    onTap: () => context.canPop()
                        ? context.pop()
                        : context.go('/listing/$listingId'),
                  ),
                  const Spacer(),
                  IconCircleButton(
                    icon: LucideIcons.heart,
                    semanticLabel: 'Save to favourites',
                    onTap: () {},
                  ),
                ],
              ),
            ),
            Positioned(
              left: 20,
              right: 20,
              top: 118,
              bottom: 182,
              child: ListView(
                padding: EdgeInsets.zero,
                children: [
                  Wrap(
                    spacing: 14,
                    runSpacing: 6,
                    children: [
                      Text(listing.state, style: SokoniText.small()),
                      Text(listing.condition, style: SokoniText.small()),
                      Text(
                        formatKobo(listing.priceKobo),
                        style: SokoniText.small(
                          color: SokoniColors.ink,
                          weight: FontWeight.w600,
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 18),
                  Text('Description', style: SokoniText.h3()),
                  const SizedBox(height: 8),
                  Text(
                    listing.description,
                    style: SokoniText.body(
                      size: 14,
                      color: SokoniColors.body,
                    ).copyWith(height: 1.55),
                  ),
                  const SizedBox(height: 18),
                  Text('Details', style: SokoniText.h3()),
                  const SizedBox(height: 8),
                  _Bullet(
                    'Category: ${listing.categoryParentName == null ? listing.categoryName : '${listing.categoryParentName} › ${listing.categoryName}'}',
                  ),
                  _Bullet('Condition: ${listing.condition}'),
                  _Bullet('Colour: ${listing.colour ?? 'Not specified'}'),
                  _Bullet(
                    'Weight: ${(listing.weightGrams / 1000).toStringAsFixed(listing.weightGrams % 1000 == 0 ? 0 : 1)} kg',
                  ),
                  _Bullet('Parcel: ${_parcel(listing.parcelSize)}'),
                  const SizedBox(height: 18),
                  SokoniCard(
                    padding: const EdgeInsets.all(16),
                    radius: 18,
                    child: Row(
                      children: [
                        Container(
                          width: 36,
                          height: 36,
                          alignment: Alignment.center,
                          decoration: const BoxDecoration(
                            color: SokoniColors.forest,
                            shape: BoxShape.circle,
                          ),
                          child: const Icon(
                            LucideIcons.shieldCheck,
                            size: 18,
                            color: SokoniColors.lime,
                          ),
                        ),
                        const SizedBox(width: 12),
                        Expanded(
                          child: Text(
                            'Pay in the app. Sokoni holds your money and releases it to the seller only after you confirm you received the item.',
                            style: SokoniText.body(
                              size: 13,
                              color: SokoniColors.ink,
                            ).copyWith(height: 1.45),
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 22),
                  Row(
                    children: [
                      Expanded(
                        child: Text(
                          'Recommended for you',
                          style: SokoniText.h3(),
                        ),
                      ),
                      Text('See all', style: SokoniText.link()),
                    ],
                  ),
                  const SizedBox(height: 12),
                  _Recommended(excludeId: listing.id),
                ],
              ),
            ),
            Positioned(
              left: 0,
              right: 0,
              bottom: 0,
              height: 172,
              child: Container(
                padding: const EdgeInsets.fromLTRB(20, 18, 20, 28),
                decoration: const BoxDecoration(
                  color: SokoniColors.surface,
                  borderRadius: BorderRadius.vertical(top: Radius.circular(28)),
                  boxShadow: [
                    BoxShadow(
                      color: Color(0x0F000000),
                      blurRadius: 30,
                      offset: Offset(0, -10),
                    ),
                  ],
                ),
                child: Row(
                  children: [
                    InitialsAvatar(initials: listing.sellerInitials, size: 44),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            listing.sellerShopName ?? listing.sellerName,
                            style: SokoniText.body(
                              size: 15,
                              weight: FontWeight.w600,
                            ),
                          ),
                          Text(listing.sellerName, style: SokoniText.small()),
                        ],
                      ),
                    ),
                    GhostButton(
                      label: 'Back to listing',
                      onPressed: () => context.go('/listing/$listingId'),
                      expand: false,
                    ),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  static String _parcel(String size) => switch (size) {
    'SMALL' => 'small (bag or shoebox)',
    'MEDIUM' => 'medium (small box)',
    'LARGE' => 'large (big box)',
    _ => size,
  };
}

class _Bullet extends StatelessWidget {
  const _Bullet(this.text);

  final String text;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 4),
      child: Text(
        '•  $text',
        style: SokoniText.body(
          size: 14,
          color: SokoniColors.body,
        ).copyWith(height: 1.7),
      ),
    );
  }
}

/// Two other active listings in the design's two-column grid.
class _Recommended extends StatelessWidget {
  const _Recommended({required this.excludeId});

  final String excludeId;

  @override
  Widget build(BuildContext context) {
    return AsyncView<ListingPage>(
      load: () => context.api.searchListings(take: 3),
      builder: (context, page, _) {
        final items = page.items
            .where((l) => l.id != excludeId)
            .take(2)
            .toList();
        if (items.isEmpty) return const SizedBox.shrink();
        return Row(
          children: [
            for (var i = 0; i < items.length; i++) ...[
              if (i > 0) const SizedBox(width: 12),
              Expanded(
                child: GestureDetector(
                  onTap: () => context.push('/listing/${items[i].id}'),
                  child: SokoniCard(
                    padding: const EdgeInsets.all(10),
                    radius: 18,
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        ListingPhoto(
                          url: items[i].coverUrl,
                          height: 96,
                          radius: 14,
                        ),
                        const SizedBox(height: 8),
                        Text(
                          items[i].title,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: SokoniText.body(size: 14),
                        ),
                        const SizedBox(height: 4),
                        Row(
                          children: [
                            Expanded(
                              child: Text(
                                formatKobo(items[i].priceKobo),
                                style: SokoniText.body(
                                  size: 15,
                                  weight: FontWeight.w700,
                                ),
                              ),
                            ),
                            ConditionPill(label: items[i].condition),
                          ],
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            ],
          ],
        );
      },
    );
  }
}
