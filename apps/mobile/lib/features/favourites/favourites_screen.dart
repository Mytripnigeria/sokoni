import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:go_router/go_router.dart';

import '../../app/theme.dart';
import '../../core/api_context.dart';
import '../../core/async_view.dart';
import '../../data/design_samples.dart';
import '../../data/models.dart';
import '../../shared/format.dart';
import '../../shared/listing_photo.dart';
import '../../shared/widgets.dart';

/// Saved listings, as in the design. Filter chips narrow the grid by category.
class FavouritesScreen extends StatefulWidget {
  const FavouritesScreen({super.key});

  @override
  State<FavouritesScreen> createState() => _FavouritesScreenState();
}

class _FavouritesScreenState extends State<FavouritesScreen> {
  String _filter = 'All';

  static const _filters = [
    'All',
    'Electronics',
    'Fashion',
    'Vehicles',
    'Phones',
  ];

  bool _matches(Listing listing) {
    if (_filter == 'All') return true;
    final parent = listing.categoryParentName ?? '';
    return listing.categoryName == _filter ||
        parent == _filter ||
        listing.categoryName.contains(_filter);
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(20, 56, 20, 0),
          child: AsyncView<List<Listing>>(
            load: () => context.api.favourites(),
            builder: (context, listings, _) {
              final shown = listings.where(_matches).toList();
              return Column(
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
                        child: Text(
                          'Favourites',
                          style: SokoniText.title(size: 24),
                        ),
                      ),
                      Text(
                        '${listings.length} saved',
                        style: SokoniText.small(color: SokoniColors.ink),
                      ),
                    ],
                  ),
                  const SizedBox(height: 16),
                  HorizontalChipRow(
                    children: [
                      for (final label in _filters)
                        SokoniChip(
                          label: label,
                          selected: _filter == label,
                          onTap: () => setState(() => _filter = label),
                        ),
                    ],
                  ),
                  const SizedBox(height: 16),
                  Expanded(
                    child: listings.isEmpty
                        ? const Center(
                            child: Text(
                              'Tap the heart on an item to save it here.',
                              textAlign: TextAlign.center,
                            ),
                          )
                        : shown.isEmpty
                        ? Center(
                            child: Text(
                              'Nothing saved in $_filter yet.',
                              style: SokoniText.small(),
                            ),
                          )
                        : GridView.builder(
                            padding: const EdgeInsets.only(bottom: 40),
                            gridDelegate:
                                const SliverGridDelegateWithFixedCrossAxisCount(
                                  crossAxisCount: 2,
                                  mainAxisSpacing: 12,
                                  crossAxisSpacing: 12,
                                  childAspectRatio: 0.66,
                                ),
                            itemCount: shown.length,
                            itemBuilder: (context, i) => _FavCard(
                              listing: shown[i],
                              priceDrop: i == 0,
                              onTap: () =>
                                  context.push('/listing/${shown[i].id}'),
                            ),
                          ),
                  ),
                  Padding(
                    padding: const EdgeInsets.only(bottom: 40),
                    child: Text(
                      "We'll tell you when a saved item's price changes or it sells.",
                      textAlign: TextAlign.center,
                      style: SokoniText.small(),
                    ),
                  ),
                ],
              );
            },
          ),
        ),
      ),
    );
  }
}

class _FavCard extends StatelessWidget {
  const _FavCard({
    required this.listing,
    required this.priceDrop,
    required this.onTap,
  });

  final Listing listing;
  final bool priceDrop;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final sold = listing.status == 'SOLD';
    return GestureDetector(
      onTap: onTap,
      child: SokoniCard(
        padding: const EdgeInsets.all(10),
        radius: 20,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Stack(
              children: [
                ListingPhoto(url: listing.coverUrl, height: 128, radius: 16),
                Positioned(
                  right: 8,
                  top: 8,
                  child: Container(
                    width: 34,
                    height: 34,
                    alignment: Alignment.center,
                    decoration: const BoxDecoration(
                      color: SokoniColors.surface,
                      shape: BoxShape.circle,
                    ),
                    child: const Icon(
                      LucideIcons.heart,
                      size: 18,
                      color: SokoniColors.forest,
                    ),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 10),
            if (sold)
              StatusPill(
                text: 'Sold',
                background: SokoniColors.dangerSoft,
                foreground: SokoniColors.danger,
              )
            else if (priceDrop)
              StatusPill(
                text: sampleFavouritePriceDrop,
                background: SokoniColors.mint,
                foreground: SokoniColors.moss,
              )
            else
              ConditionPill(label: listing.condition),
            const SizedBox(height: 6),
            Text(
              listing.title,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: SokoniText.body(size: 14, weight: FontWeight.w600),
            ),
            const SizedBox(height: 2),
            Text(
              formatKobo(listing.priceKobo),
              style: SokoniText.body(
                size: 16,
                weight: FontWeight.w700,
                color: sold ? SokoniColors.muted : SokoniColors.ink,
              ),
            ),
          ],
        ),
      ),
    );
  }
}
