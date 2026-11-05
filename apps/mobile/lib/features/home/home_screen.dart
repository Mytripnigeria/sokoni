import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:provider/provider.dart';

import '../../app/theme.dart';
import '../../core/api_context.dart';
import '../../core/async_view.dart';
import '../../core/location.dart';
import '../../data/locations.dart';
import '../../data/models.dart';
import '../../shared/format.dart';
import '../../shared/listing_photo.dart';
import '../../shared/skeleton.dart';
import '../../shared/widgets.dart';
import 'location_picker.dart';

/// Browse screen, open to guests. Sections: featured, boosted, near the chosen state, and today's deals.
class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key});

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  String? _categoryId;
  String _quick = 'Near me';

  Future<_HomeData> _load(String? state) async {
    final api = context.api;
    final sort = _quick == 'Low to High' ? 'price_asc' : 'newest';
    final results = await Future.wait([
      api.catalogue(),
      api.searchListings(section: 'featured', take: 8),
      api.searchListings(section: 'boosted', take: 8),
      api.searchListings(state: state, take: 6),
      api.searchListings(
        categoryId: _categoryId,
        sort: sort,
        maxPriceKobo: _quick == 'Under ₦500k' ? 50000000 : null,
        take: 10,
      ),
    ]);
    return _HomeData(
      catalogue: results[0] as Catalogue,
      featured: (results[1] as ListingPage).items,
      boosted: (results[2] as ListingPage).items,
      nearby: (results[3] as ListingPage).items,
      latest: (results[4] as ListingPage).items,
    );
  }

  Future<void> _pickLocation(LocationController location) async {
    final picked = await showLocationPicker(context, location.state);
    if (picked == null || !mounted) return;
    await location.select(picked.state);
  }

  @override
  Widget build(BuildContext context) {
    final location = context.watch<LocationController>();
    final state = location.state;
    return SafeArea(
      bottom: false,
      child: AsyncView<_HomeData>(
        key: ValueKey('$state|$_categoryId|$_quick'),
        load: () => _load(state),
        loading: (_) => _HomeSkeleton(state: state),
        builder: (context, data, _) => Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            _HomeHeader(
              state: state,
              onAddress: () => _pickLocation(location),
              onSearch: () => context.go('/home/search'),
              onFavourites: () => context.push('/favourites'),
              onNotifications: () => context.push('/account/notifications'),
            ),
            Expanded(
              child: ListView(
                padding: const EdgeInsets.fromLTRB(20, 16, 20, 110),
                children: [
                  _CategoryTabs(
                    parents: data.catalogue.categories
                        .where((c) => c.parentId == null)
                        .toList(),
                    selectedId: _categoryId,
                    onSelect: (id) => setState(() => _categoryId = id),
                  ),
                  const SizedBox(height: 14),
                  HorizontalChipRow(
                    children: [
                      for (final label in const [
                        'Near me',
                        'Safe Pay',
                        'Low to High',
                        'Under ₦500k',
                        'New today',
                      ])
                        SokoniChip(
                          label: label,
                          selected: _quick == label,
                          onTap: () => setState(() => _quick = label),
                        ),
                    ],
                  ),
                  if (data.featured.isNotEmpty) ...[
                    const SizedBox(height: 28),
                    _SectionHeader(
                      title: 'Featured',
                      subtitle: 'Hand-picked by Sokoni',
                      onSeeAll: () => context.go('/home/search'),
                    ),
                    const SizedBox(height: 14),
                    SizedBox(
                      height: 262,
                      child: ListView.separated(
                        scrollDirection: Axis.horizontal,
                        itemCount: data.featured.length,
                        separatorBuilder: (_, _) => const SizedBox(width: 14),
                        itemBuilder: (context, i) => _FeaturedCard(
                          listing: data.featured[i],
                          onTap: () =>
                              context.push('/listing/${data.featured[i].id}'),
                        ),
                      ),
                    ),
                  ],
                  if (data.boosted.isNotEmpty) ...[
                    const SizedBox(height: 28),
                    _SectionHeader(
                      title: 'Boosted',
                      subtitle: 'Sellers promoting their items',
                      onSeeAll: () => context.go('/home/search'),
                    ),
                    const SizedBox(height: 14),
                    _DealRow(listings: data.boosted),
                  ],
                  const SizedBox(height: 28),
                  _SectionHeader(
                    title: state == null
                        ? 'Across Nigeria'
                        : 'Near ${locationLabel(state)}',
                    subtitle: state == null
                        ? 'Items from every state'
                        : 'Items listed in your state',
                    onSeeAll: () => context.go('/home/search'),
                  ),
                  const SizedBox(height: 14),
                  if (data.nearby.isEmpty)
                    _EmptyBlock(
                      icon: LucideIcons.mapPin,
                      text: state == null
                          ? 'Nothing listed yet.'
                          : 'Nothing listed in ${locationLabel(state)} yet. Try another state.',
                    )
                  else
                    GridView.count(
                      crossAxisCount: 2,
                      mainAxisSpacing: 14,
                      crossAxisSpacing: 14,
                      childAspectRatio: 0.66,
                      shrinkWrap: true,
                      physics: const NeverScrollableScrollPhysics(),
                      children: [
                        for (final listing in data.nearby)
                          _DealCard(
                            listing: listing,
                            onTap: () => context.push('/listing/${listing.id}'),
                            width: null,
                          ),
                      ],
                    ),
                  const SizedBox(height: 28),
                  _SectionHeader(
                    title: "Today's top deals",
                    subtitle: 'Latest listings',
                    onSeeAll: () => context.go('/home/search'),
                  ),
                  const SizedBox(height: 14),
                  if (data.latest.isEmpty)
                    const _EmptyBlock(
                      icon: LucideIcons.package,
                      text: 'No deals in this category yet.',
                    )
                  else
                    _DealRow(listings: data.latest),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _HomeData {
  const _HomeData({
    required this.catalogue,
    required this.featured,
    required this.boosted,
    required this.nearby,
    required this.latest,
  });

  final Catalogue catalogue;
  final List<Listing> featured;
  final List<Listing> boosted;
  final List<Listing> nearby;
  final List<Listing> latest;
}

class _HomeSkeleton extends StatelessWidget {
  const _HomeSkeleton({required this.state});

  final String? state;

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.fromLTRB(20, 16, 20, 110),
      physics: const NeverScrollableScrollPhysics(),
      children: const [
        SkeletonBox(width: 180, height: 40, radius: 999),
        SizedBox(height: 24),
        SkeletonBox(width: 260, height: 30, radius: 8),
        SizedBox(height: 20),
        SkeletonBox(height: 52, radius: 999),
        SizedBox(height: 28),
        SkeletonBox(width: 180, height: 22, radius: 6),
        SizedBox(height: 16),
        SkeletonCardRow(width: 260, height: 262, count: 2),
        SizedBox(height: 28),
        SkeletonCardRow(count: 3),
        SizedBox(height: 28),
        SkeletonGrid(count: 4),
      ],
    );
  }
}

/// The header from the design. Forest background: delivery address on the left, the Sokoni logo on the right.
/// Below it the search bar, with favourites and notifications beside it. The categories sit directly under this.
class _HomeHeader extends StatelessWidget {
  const _HomeHeader({
    required this.state,
    required this.onAddress,
    required this.onSearch,
    required this.onFavourites,
    required this.onNotifications,
  });

  final String? state;
  final VoidCallback onAddress;
  final VoidCallback onSearch;
  final VoidCallback onFavourites;
  final VoidCallback onNotifications;

  @override
  Widget build(BuildContext context) {
    final place = state == null ? 'All of Nigeria' : locationLabel(state!);
    return Container(
      color: SokoniColors.forest,
      padding: const EdgeInsets.fromLTRB(20, 10, 20, 18),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Expanded(
                child: Semantics(
                  button: true,
                  label: 'Delivery area: $place. Change',
                  child: InkWell(
                    borderRadius: BorderRadius.circular(12),
                    onTap: onAddress,
                    child: Padding(
                      padding: const EdgeInsets.symmetric(vertical: 2),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            'Delivery ASAP',
                            style: SokoniText.body(
                              size: 13,
                              weight: FontWeight.w600,
                            ).copyWith(color: SokoniColors.lime),
                          ),
                          const SizedBox(height: 2),
                          Row(
                            children: [
                              Flexible(
                                child: Text(
                                  place,
                                  overflow: TextOverflow.ellipsis,
                                  style: SokoniText.body(
                                    size: 17,
                                    weight: FontWeight.w700,
                                  ).copyWith(color: SokoniColors.surface),
                                ),
                              ),
                              const SizedBox(width: 4),
                              const Icon(
                                LucideIcons.chevronDown,
                                size: 18,
                                color: SokoniColors.surface,
                              ),
                            ],
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
              ),
              Image.asset(
                'assets/images/sokoni_logo_light.png',
                height: 30,
                semanticLabel: 'Sokoni',
              ),
            ],
          ),
          const SizedBox(height: 16),
          Row(
            children: [
              Expanded(child: _HeaderSearch(onTap: onSearch)),
              const SizedBox(width: 8),
              IconCircleButton(
                icon: LucideIcons.heart,
                semanticLabel: 'Favourites',
                size: 46,
                onTap: onFavourites,
              ),
              const SizedBox(width: 8),
              IconCircleButton(
                icon: LucideIcons.bell,
                semanticLabel: 'Notifications',
                size: 46,
                onTap: onNotifications,
              ),
            ],
          ),
        ],
      ),
    );
  }
}

/// Search field on the forest header. Tapping it opens search.
class _HeaderSearch extends StatelessWidget {
  const _HeaderSearch({required this.onTap});

  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: SokoniColors.surface,
      borderRadius: BorderRadius.circular(16),
      child: InkWell(
        borderRadius: BorderRadius.circular(16),
        onTap: onTap,
        child: SizedBox(
          height: 46,
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 16),
            child: Row(
              children: [
                const Icon(
                  LucideIcons.search,
                  size: 18,
                  color: SokoniColors.ink,
                ),
                const SizedBox(width: 10),
                Text(
                  'Search for anything',
                  style: SokoniText.body(size: 15, color: SokoniColors.muted),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _SectionHeader extends StatelessWidget {
  const _SectionHeader({
    required this.title,
    required this.subtitle,
    required this.onSeeAll,
  });

  final String title;
  final String subtitle;
  final VoidCallback onSeeAll;

  @override
  Widget build(BuildContext context) {
    return Row(
      crossAxisAlignment: CrossAxisAlignment.end,
      children: [
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(title, style: SokoniText.h2()),
              Text(subtitle, style: SokoniText.small()),
            ],
          ),
        ),
        GestureDetector(
          onTap: onSeeAll,
          child: Padding(
            padding: const EdgeInsets.only(bottom: 2),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Text('See all', style: SokoniText.link()),
                const SizedBox(width: 2),
                const Icon(
                  LucideIcons.chevronRight,
                  size: 16,
                  color: SokoniColors.moss,
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }
}

class _EmptyBlock extends StatelessWidget {
  const _EmptyBlock({required this.icon, required this.text});

  final IconData icon;
  final String text;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(24),
      decoration: BoxDecoration(
        color: SokoniColors.surface,
        borderRadius: BorderRadius.circular(20),
      ),
      child: Column(
        children: [
          Icon(icon, size: 28, color: SokoniColors.muted),
          const SizedBox(height: 10),
          Text(text, textAlign: TextAlign.center, style: SokoniText.small()),
        ],
      ),
    );
  }
}

/// Underlined category tabs. The selected tab is moss with a 2px underline.
class _CategoryTabs extends StatelessWidget {
  const _CategoryTabs({
    required this.parents,
    required this.selectedId,
    required this.onSelect,
  });

  final List<Category> parents;
  final String? selectedId;
  final ValueChanged<String?> onSelect;

  @override
  Widget build(BuildContext context) {
    return Container(
      decoration: const BoxDecoration(
        border: Border(bottom: BorderSide(color: Color(0xFFDADDD6))),
      ),
      child: SingleChildScrollView(
        scrollDirection: Axis.horizontal,
        child: Row(
          children: [
            _tab('All', null),
            for (final parent in parents) ...[
              const SizedBox(width: 22),
              _tab(parent.name, parent.id),
            ],
          ],
        ),
      ),
    );
  }

  Widget _tab(String label, String? id) {
    final on = selectedId == id;
    return GestureDetector(
      onTap: () => onSelect(id),
      child: Container(
        padding: const EdgeInsets.only(bottom: 10),
        decoration: BoxDecoration(
          border: Border(
            bottom: BorderSide(
              color: on ? SokoniColors.moss : Colors.transparent,
              width: 2,
            ),
          ),
        ),
        child: Text(
          label,
          style: SokoniText.body(
            size: 15,
            color: on ? SokoniColors.moss : SokoniColors.body,
            weight: on ? FontWeight.w600 : FontWeight.w400,
          ),
        ),
      ),
    );
  }
}

/// Horizontal row of deal cards.
class _DealRow extends StatelessWidget {
  const _DealRow({required this.listings});

  final List<Listing> listings;

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      height: 254,
      child: ListView.separated(
        scrollDirection: Axis.horizontal,
        itemCount: listings.length,
        separatorBuilder: (_, _) => const SizedBox(width: 12),
        itemBuilder: (context, i) => _DealCard(
          listing: listings[i],
          onTap: () => context.push('/listing/${listings[i].id}'),
          width: 165,
        ),
      ),
    );
  }
}

/// Deal card. Passing a null width fills the grid cell.
class _DealCard extends StatelessWidget {
  const _DealCard({
    required this.listing,
    required this.onTap,
    required this.width,
  });

  final Listing listing;
  final VoidCallback onTap;
  final double? width;

  @override
  Widget build(BuildContext context) {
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
                      height: 132,
                      radius: 16,
                    ),
                    if (listing.boosted)
                      const Positioned(
                        left: 10,
                        top: 10,
                        child: _Tag(label: 'Boosted', icon: LucideIcons.zap),
                      )
                    else if (listing.status != 'ACTIVE')
                      Positioned(
                        left: 10,
                        top: 10,
                        child: _Tag(
                          label: listing.status == 'SOLD' ? 'Sold' : 'Reserved',
                        ),
                      ),
                  ],
                ),
                const SizedBox(height: 12),
                Text(
                  listing.title,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: SokoniText.body(size: 14, weight: FontWeight.w500),
                ),
                const SizedBox(height: 6),
                Text(
                  formatKobo(listing.priceKobo),
                  style: SokoniText.body(size: 17, weight: FontWeight.w700),
                ),
                const SizedBox(height: 6),
                Row(
                  children: [
                    ConditionPill(label: listing.condition),
                    const SizedBox(width: 6),
                    Flexible(
                      child: Text(
                        locationLabel(listing.state),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: SokoniText.small().copyWith(fontSize: 11),
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// Large card for the featured row.
class _FeaturedCard extends StatelessWidget {
  const _FeaturedCard({required this.listing, required this.onTap});

  final Listing listing;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      width: 260,
      child: Material(
        color: SokoniColors.surface,
        borderRadius: BorderRadius.circular(22),
        child: InkWell(
          borderRadius: BorderRadius.circular(22),
          onTap: onTap,
          child: Padding(
            padding: const EdgeInsets.all(12),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Stack(
                  children: [
                    ListingPhoto(
                      url: listing.coverUrl,
                      height: 150,
                      radius: 16,
                    ),
                    const Positioned(
                      left: 10,
                      top: 10,
                      child: _Tag(
                        label: 'Featured',
                        icon: LucideIcons.sparkles,
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 12),
                Text(
                  listing.title,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: SokoniText.body(size: 15, weight: FontWeight.w600),
                ),
                const SizedBox(height: 4),
                Row(
                  children: [
                    Expanded(
                      child: Text(
                        formatKobo(listing.priceKobo),
                        style: SokoniText.body(
                          size: 17,
                          weight: FontWeight.w700,
                        ),
                      ),
                    ),
                    ConditionPill(label: listing.condition),
                  ],
                ),
                const SizedBox(height: 4),
                Text(locationLabel(listing.state), style: SokoniText.small()),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// Forest tag over a photo, with an optional icon.
class _Tag extends StatelessWidget {
  const _Tag({required this.label, this.icon});

  final String label;
  final IconData? icon;

  @override
  Widget build(BuildContext context) {
    return Container(
      height: 26,
      padding: const EdgeInsets.symmetric(horizontal: 10),
      alignment: Alignment.center,
      decoration: BoxDecoration(
        color: SokoniColors.forest,
        borderRadius: BorderRadius.circular(999),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          if (icon != null) ...[
            Icon(icon, size: 12, color: SokoniColors.lime),
            const SizedBox(width: 4),
          ],
          Text(
            label,
            style: SokoniText.body(
              size: 12,
              color: SokoniColors.lime,
              weight: FontWeight.w600,
            ),
          ),
        ],
      ),
    );
  }
}
