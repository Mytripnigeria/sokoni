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
import '../listing/listing_actions.dart';

/// My adverts, as in the design: a title with a New button, underlined status tabs, listing cards and the boost banner.
class MyAdvertsScreen extends StatefulWidget {
  const MyAdvertsScreen({super.key});

  @override
  State<MyAdvertsScreen> createState() => _MyAdvertsScreenState();
}

class _MyAdvertsScreenState extends State<MyAdvertsScreen> {
  static const _tabs = [
    ('Active', ['ACTIVE', 'HIDDEN']),
    ('Reserved', ['RESERVED']),
    ('Sold', ['SOLD']),
    ('Drafts', ['DRAFT']),
  ];

  int _tab = 0;

  @override
  Widget build(BuildContext context) {
    final (label, statuses) = _tabs[_tab];
    return SafeArea(
      bottom: false,
      child: Padding(
        padding: const EdgeInsets.fromLTRB(20, 56, 20, 0),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Row(
              children: [
                Expanded(
                  child: Text('My adverts', style: SokoniText.h2(size: 28)),
                ),
                GestureDetector(
                  onTap: () => context.push('/sell/photos'),
                  child: Container(
                    height: 40,
                    padding: const EdgeInsets.symmetric(horizontal: 16),
                    decoration: BoxDecoration(
                      color: SokoniColors.forest,
                      borderRadius: BorderRadius.circular(999),
                    ),
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        const Icon(
                          LucideIcons.plus,
                          size: 18,
                          color: SokoniColors.lime,
                        ),
                        const SizedBox(width: 6),
                        Text(
                          'New',
                          style: SokoniText.body(
                            size: 14,
                            color: SokoniColors.lime,
                            weight: FontWeight.w600,
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 16),
            Container(
              decoration: const BoxDecoration(
                border: Border(bottom: BorderSide(color: Color(0xFFDADDD6))),
              ),
              child: SingleChildScrollView(
                scrollDirection: Axis.horizontal,
                child: Row(
                  children: [
                    for (var i = 0; i < _tabs.length; i++)
                      Padding(
                        padding: EdgeInsets.only(
                          right: i == _tabs.length - 1 ? 0 : 22,
                        ),
                        child: GestureDetector(
                          onTap: () => setState(() => _tab = i),
                          child: Container(
                            padding: const EdgeInsets.only(bottom: 10),
                            decoration: BoxDecoration(
                              border: Border(
                                bottom: BorderSide(
                                  color: i == _tab
                                      ? SokoniColors.moss
                                      : Colors.transparent,
                                  width: 2,
                                ),
                              ),
                            ),
                            child: Text(
                              _tabs[i].$1,
                              style: SokoniText.body(
                                size: 15,
                                color: i == _tab
                                    ? SokoniColors.moss
                                    : SokoniColors.body,
                                weight: i == _tab
                                    ? FontWeight.w600
                                    : FontWeight.w400,
                              ),
                            ),
                          ),
                        ),
                      ),
                  ],
                ),
              ),
            ),
            const SizedBox(height: 16),
            Expanded(
              child: AsyncView<List<Listing>>(
                key: ValueKey(label),
                load: () => context.api.myListings(statuses),
                empty: (context) => Center(
                  child: Padding(
                    padding: const EdgeInsets.all(28),
                    child: Text(
                      _emptyText(label),
                      textAlign: TextAlign.center,
                      style: SokoniText.small(),
                    ),
                  ),
                ),
                builder: (context, listings, reload) {
                  Listing? boostable;
                  for (final listing in listings) {
                    if (listing.isActive) {
                      boostable = listing;
                      break;
                    }
                  }
                  return ListView(
                    padding: const EdgeInsets.only(bottom: 110),
                    children: [
                      for (final listing in listings) ...[
                        _AdvertCard(
                          listing: listing,
                          onOpen: () => context.push('/listing/${listing.id}'),
                          onManage: () => showAdvertActions(context, listing)
                              .then((changed) {
                                if (changed == true) reload();
                              }),
                        ),
                        const SizedBox(height: 12),
                      ],
                      if (_tab == 0 && boostable != null)
                        _BoostBanner(listing: boostable),
                    ],
                  );
                },
              ),
            ),
          ],
        ),
      ),
    );
  }

  static String _emptyText(String tab) => switch (tab) {
    'Active' => 'Nothing for sale yet. Tap New to list your first item.',
    'Reserved' => 'No items are waiting for payment or delivery.',
    'Sold' => 'Completed sales show up here.',
    _ => 'Drafts you save appear here.',
  };
}

/// Forest banner from the design: "Get more views" with a lime Boost button for an active listing.
class _BoostBanner extends StatelessWidget {
  const _BoostBanner({required this.listing});

  final Listing listing;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: SokoniColors.forest,
        borderRadius: BorderRadius.circular(20),
      ),
      child: Row(
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Get more views',
                  style: SokoniText.body(
                    size: 14,
                    color: SokoniColors.surface,
                    weight: FontWeight.w600,
                  ),
                ),
                Text(
                  'Boost your advert to reach more buyers nearby.',
                  style: SokoniText.small(color: const Color(0xFFC9D6CF)),
                ),
              ],
            ),
          ),
          const SizedBox(width: 12),
          OutlinedButton(
            onPressed: () => context.push('/boost/${listing.id}'),
            style: OutlinedButton.styleFrom(
              foregroundColor: SokoniColors.lime,
              side: const BorderSide(color: SokoniColors.lime),
              shape: const StadiumBorder(),
              minimumSize: const Size(0, 36),
            ),
            child: Text(
              'Boost',
              style: SokoniText.body(
                size: 14,
                color: SokoniColors.lime,
                weight: FontWeight.w600,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

/// Advert card from the design: 72px photo, title, price, a status pill and the manage action.
class _AdvertCard extends StatelessWidget {
  const _AdvertCard({
    required this.listing,
    required this.onOpen,
    required this.onManage,
  });

  final Listing listing;
  final VoidCallback onOpen;
  final VoidCallback onManage;

  @override
  Widget build(BuildContext context) {
    final (text, background, foreground) = switch (listing.status) {
      'ACTIVE' => ('Active', SokoniColors.mint, SokoniColors.moss),
      'HIDDEN' => ('Hidden', SokoniColors.chip, SokoniColors.body),
      'RESERVED' => (
        'Reserved for buyer',
        SokoniColors.warnBackground,
        SokoniColors.warnText,
      ),
      'SOLD' => ('Sold', SokoniColors.chip, SokoniColors.body),
      'DRAFT' => ('Draft', SokoniColors.chip, SokoniColors.body),
      _ => (listing.status, SokoniColors.chip, SokoniColors.body),
    };
    return GestureDetector(
      onTap: onOpen,
      child: SokoniCard(
        padding: const EdgeInsets.all(12),
        radius: 20,
        child: Row(
          children: [
            SizedBox(
              width: 72,
              height: 72,
              child: ListingPhoto(
                url: listing.coverUrl,
                height: 72,
                radius: 14,
              ),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    listing.title,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: SokoniText.body(size: 15, weight: FontWeight.w600),
                  ),
                  const SizedBox(height: 2),
                  Text(
                    formatKobo(listing.priceKobo),
                    style: SokoniText.body(size: 15, weight: FontWeight.w700),
                  ),
                  const SizedBox(height: 8),
                  StatusPill(
                    text: text,
                    background: background,
                    foreground: foreground,
                  ),
                ],
              ),
            ),
            IconButton(
              tooltip: 'Manage advert',
              onPressed: onManage,
              icon: const Icon(
                LucideIcons.moreHorizontal,
                color: SokoniColors.muted,
              ),
            ),
          ],
        ),
      ),
    );
  }
}
