import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../app/theme.dart';
import '../../core/api_client.dart';
import '../../core/api_context.dart';
import '../../core/async_view.dart';
import '../../core/session_guard.dart';
import '../../data/locations.dart';
import '../../data/models.dart';
import '../../shared/format.dart';
import '../../shared/listing_photo.dart';
import '../../shared/skeleton.dart';
import '../../shared/widgets.dart';
import 'listing_actions.dart';
import 'make_offer_sheet.dart';

/// Product details: photo gallery, price and Safe Pay, title, seller, specifications, description and the buying actions.
class ListingScreen extends StatefulWidget {
  const ListingScreen({super.key, required this.listingId});

  final String listingId;

  @override
  State<ListingScreen> createState() => _ListingScreenState();
}

class _ListingScreenState extends State<ListingScreen> {
  final _reload = ValueNotifier<int>(0);

  @override
  void dispose() {
    _reload.dispose();
    super.dispose();
  }

  String get _location => '/listing/${widget.listingId}';

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: SokoniColors.background,
      body: ValueListenableBuilder<int>(
        valueListenable: _reload,
        builder: (context, _, _) => AsyncView<Listing>(
          key: ValueKey(_reload.value),
          load: () => context.api.listing(widget.listingId),
          loading: (_) => const _DetailsSkeleton(),
          builder: (context, listing, _) => _body(context, listing),
        ),
      ),
    );
  }

  Widget _body(BuildContext context, Listing listing) {
    final owner = listing.isOwner;
    final breadcrumb = [
      listing.categoryParentName,
      listing.categoryName,
    ].whereType<String>().join(' · ').toUpperCase();
    return Stack(
      children: [
        ListView(
          padding: EdgeInsets.zero,
          children: [
            _Hero(
              photos: listing.photos,
              favourited: listing.favourited,
              onFavourite: owner ? null : () => _toggleFavourite(listing),
              onBack: () =>
                  context.canPop() ? context.pop() : context.go('/home'),
            ),
            Transform.translate(
              offset: const Offset(0, -28),
              child: Container(
                padding: const EdgeInsets.fromLTRB(20, 24, 20, 160),
                decoration: const BoxDecoration(
                  color: SokoniColors.surface,
                  borderRadius: BorderRadius.vertical(top: Radius.circular(28)),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    if (breadcrumb.isNotEmpty)
                      Text(
                        breadcrumb,
                        style: SokoniText.body(
                          size: 11,
                          color: SokoniColors.muted,
                          weight: FontWeight.w600,
                        ).copyWith(letterSpacing: 0.9),
                      ),
                    const SizedBox(height: 8),
                    Text(
                      listing.title,
                      style: SokoniText.title(size: 22).copyWith(height: 1.25),
                    ),
                    const SizedBox(height: 14),
                    Row(
                      children: [
                        Expanded(
                          child: Text(
                            formatKobo(listing.priceKobo),
                            style: SokoniText.title(
                              size: 28,
                            ).copyWith(color: SokoniColors.forest),
                          ),
                        ),
                        const _SafePayBadge(),
                      ],
                    ),
                    const SizedBox(height: 12),
                    Wrap(
                      spacing: 14,
                      runSpacing: 8,
                      crossAxisAlignment: WrapCrossAlignment.center,
                      children: [
                        ConditionPill(label: listing.condition),
                        _MetaPill(
                          icon: LucideIcons.mapPin,
                          text: locationLabel(listing.state),
                        ),
                        if (listing.createdAt != null)
                          _MetaPill(
                            icon: LucideIcons.clock,
                            text: 'Posted ${_ago(listing.createdAt!)}',
                          ),
                      ],
                    ),
                    if (!listing.isActive && !owner) ...[
                      const SizedBox(height: 18),
                      _StatusBanner(status: listing.status),
                    ],
                    const SizedBox(height: 22),
                    _SellerCard(listing: listing),
                    const SizedBox(height: 26),
                    Text('Specifications', style: SokoniText.h3()),
                    const SizedBox(height: 6),
                    _SpecTable(rows: _specRows(listing)),
                    const SizedBox(height: 26),
                    Text('About this item', style: SokoniText.h3()),
                    const SizedBox(height: 8),
                    _Description(text: listing.description),
                    const SizedBox(height: 26),
                    const _SafePayCard(),
                    const SizedBox(height: 12),
                    const _InfoCard(
                      icon: LucideIcons.truck,
                      title: 'Delivery at checkout',
                      body:
                          'Choose a delivery option at checkout. Sokoni fulfilment collects the item from the seller and tracks it to you.',
                    ),
                  ],
                ),
              ),
            ),
          ],
        ),
        Positioned(
          left: 0,
          right: 0,
          bottom: 0,
          child: _ActionBar(
            listing: listing,
            onMessage: () => _message(listing),
            onMakeOffer: () => _makeOffer(listing),
            onBuy: () => _buy(listing),
            onManage: () => showAdvertActions(context, listing).then((changed) {
              if (changed == true) _reload.value++;
            }),
          ),
        ),
      ],
    );
  }

  static List<(String, String)> _specRows(Listing listing) => [
    ('Condition', listing.condition),
    ('Category', listing.categoryName),
    ('Location', locationLabel(listing.state)),
    ('Weight', _weightLabel(listing.weightGrams)),
    ('Parcel size', _parcelLabel(listing.parcelSize)),
    if (_showColour(listing.colour)) ('Colour', listing.colour!),
  ];

  /// Colours stored as hex codes read as noise to a buyer, so only names are shown.
  static final _hexColour = RegExp(r'^#?[0-9a-fA-F]{6}$');

  static bool _showColour(String? colour) =>
      colour != null && colour.isNotEmpty && !_hexColour.hasMatch(colour);

  static String _weightLabel(int grams) {
    if (grams >= 1000) {
      final kg = grams / 1000;
      return '${kg.toStringAsFixed(grams % 1000 == 0 ? 0 : 1)} kg';
    }
    return '$grams g';
  }

  static String _parcelLabel(String size) => switch (size) {
    'SMALL' => 'Small',
    'MEDIUM' => 'Medium',
    'LARGE' => 'Large',
    _ => size,
  };

  Future<void> _toggleFavourite(Listing listing) async {
    if (!ensureSignedIn(context, _location)) return;
    try {
      if (listing.favourited) {
        await context.api.unfavourite(listing.id);
      } else {
        await context.api.favourite(listing.id);
      }
      _reload.value++;
    } on ApiException catch (error) {
      _toast(error.message);
    }
  }

  Future<void> _makeOffer(Listing listing) async {
    if (!ensureSignedIn(context, _location)) return;
    final offer = await showMakeOfferSheet(context, listing);
    if (offer != null && mounted) {
      _toast('Offer sent to ${listing.sellerName.split(' ').first}');
    }
  }

  Future<void> _buy(Listing listing) async {
    if (!ensureSignedIn(context, _location)) return;
    final accepted = await acceptedOfferFor(context, listing.id);
    if (!mounted) return;
    context.push(
      accepted != null
          ? '/price-locked/${listing.id}'
          : '/checkout/${listing.id}',
    );
  }

  Future<void> _message(Listing listing) async {
    if (!ensureSignedIn(context, _location)) return;
    try {
      final conversation = await context.api.openConversation(listing.id);
      if (mounted) context.push('/conversation/${conversation.id}');
    } on ApiException catch (error) {
      _toast(error.message);
    }
  }

  void _toast(String message) => ScaffoldMessenger.of(
    context,
  ).showSnackBar(SnackBar(content: Text(message)));

  static String _ago(DateTime at) {
    final diff = DateTime.now().difference(at);
    if (diff.inMinutes < 60) {
      return '${diff.inMinutes < 1 ? 1 : diff.inMinutes} min ago';
    }
    if (diff.inHours < 24) {
      return '${diff.inHours} hour${diff.inHours == 1 ? '' : 's'} ago';
    }
    return '${diff.inDays} d ago';
  }
}

class _Description extends StatefulWidget {
  const _Description({required this.text});

  final String text;

  @override
  State<_Description> createState() => _DescriptionState();
}

class _DescriptionState extends State<_Description> {
  bool _expanded = false;

  @override
  Widget build(BuildContext context) {
    final long = widget.text.length > 140;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          widget.text,
          maxLines: _expanded || !long ? null : 3,
          overflow: _expanded || !long
              ? TextOverflow.visible
              : TextOverflow.ellipsis,
          style: SokoniText.small(
            color: SokoniColors.body,
          ).copyWith(fontSize: 14, height: 1.5),
        ),
        if (long)
          GestureDetector(
            onTap: () => setState(() => _expanded = !_expanded),
            child: Padding(
              padding: const EdgeInsets.only(top: 6),
              child: Text(
                _expanded ? 'Show less ‹' : 'Read more ›',
                style: SokoniText.link(),
              ),
            ),
          ),
      ],
    );
  }
}

/// Photo gallery with a gradient, a back button, a favourite button and page dots.
class _Hero extends StatefulWidget {
  const _Hero({
    required this.photos,
    required this.favourited,
    required this.onFavourite,
    required this.onBack,
  });

  final List<Photo> photos;
  final bool favourited;
  final VoidCallback? onFavourite;
  final VoidCallback onBack;

  @override
  State<_Hero> createState() => _HeroState();
}

class _HeroState extends State<_Hero> {
  final _controller = PageController();
  int _page = 0;

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final count = widget.photos.length;
    final top = MediaQuery.paddingOf(context).top;
    return SizedBox(
      height: 400,
      child: Stack(
        fit: StackFit.expand,
        children: [
          count == 0
              ? const ListingPhoto(url: null, height: 400, radius: 0)
              : PageView.builder(
                  controller: _controller,
                  itemCount: count,
                  onPageChanged: (i) => setState(() => _page = i),
                  itemBuilder: (context, i) => ListingPhoto(
                    url: widget.photos[i].url,
                    height: 400,
                    radius: 0,
                  ),
                ),
          const Positioned(
            left: 0,
            right: 0,
            bottom: 0,
            height: 120,
            child: IgnorePointer(
              child: DecoratedBox(
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                    begin: Alignment.topCenter,
                    end: Alignment.bottomCenter,
                    colors: [Color(0x00000000), Color(0x66000000)],
                  ),
                ),
              ),
            ),
          ),
          Positioned(
            left: 16,
            right: 16,
            top: top + 8,
            child: Row(
              children: [
                IconCircleButton(
                  icon: LucideIcons.chevronLeft,
                  semanticLabel: 'Back',
                  onTap: widget.onBack,
                ),
                const Spacer(),
                if (widget.onFavourite != null)
                  IconCircleButton(
                    icon: LucideIcons.heart,
                    semanticLabel: widget.favourited
                        ? 'Remove from favourites'
                        : 'Save to favourites',
                    iconColor: widget.favourited
                        ? SokoniColors.danger
                        : SokoniColors.ink,
                    onTap: widget.onFavourite,
                  ),
              ],
            ),
          ),
          if (count > 1)
            Positioned(
              left: 0,
              right: 0,
              bottom: 44,
              child: IgnorePointer(
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    for (var i = 0; i < count; i++)
                      AnimatedContainer(
                        duration: const Duration(milliseconds: 200),
                        margin: const EdgeInsets.symmetric(horizontal: 3),
                        width: i == _page ? 18 : 6,
                        height: 6,
                        decoration: BoxDecoration(
                          color: i == _page
                              ? SokoniColors.surface
                              : SokoniColors.surface.withValues(alpha: 0.5),
                          borderRadius: BorderRadius.circular(999),
                        ),
                      ),
                  ],
                ),
              ),
            ),
        ],
      ),
    );
  }
}

class _MetaPill extends StatelessWidget {
  const _MetaPill({required this.icon, required this.text});

  final IconData icon;
  final String text;

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Icon(icon, size: 14, color: SokoniColors.muted),
        const SizedBox(width: 4),
        Text(text, style: SokoniText.small()),
      ],
    );
  }
}

/// The seller's shop, in a bordered card.
class _SellerCard extends StatelessWidget {
  const _SellerCard({required this.listing});

  final Listing listing;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: SokoniColors.background,
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: SokoniColors.outline),
      ),
      child: Row(
        children: [
          InitialsAvatar(initials: listing.sellerInitials, size: 46),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  listing.sellerShopName ?? listing.sellerName,
                  style: SokoniText.body(size: 15, weight: FontWeight.w600),
                ),
                const SizedBox(height: 2),
                Text(
                  listing.isOwner
                      ? 'This is your advert'
                      : 'Sold by ${listing.sellerName}',
                  style: SokoniText.small(),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

/// Specifications as a list with hairline dividers. Only facts the listing holds are shown.
class _SpecTable extends StatelessWidget {
  const _SpecTable({required this.rows});

  final List<(String, String)> rows;

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        for (var i = 0; i < rows.length; i++) ...[
          Padding(
            padding: const EdgeInsets.symmetric(vertical: 13),
            child: Row(
              children: [
                Expanded(child: Text(rows[i].$1, style: SokoniText.small())),
                Expanded(
                  child: Text(
                    rows[i].$2,
                    textAlign: TextAlign.right,
                    overflow: TextOverflow.ellipsis,
                    style: SokoniText.body(size: 14, weight: FontWeight.w600),
                  ),
                ),
              ],
            ),
          ),
          if (i < rows.length - 1)
            const Divider(height: 1, color: SokoniColors.outline),
        ],
      ],
    );
  }
}

/// Safe Pay protection, on a forest card so it stands out from the listing copy.
class _SafePayCard extends StatelessWidget {
  const _SafePayCard();

  @override
  Widget build(BuildContext context) {
    const points = [
      'Your payment is held until you confirm delivery.',
      'The seller is paid only after you confirm.',
    ];
    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: SokoniColors.forest,
        borderRadius: BorderRadius.circular(22),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                width: 40,
                height: 40,
                alignment: Alignment.center,
                decoration: const BoxDecoration(
                  color: SokoniColors.lime,
                  shape: BoxShape.circle,
                ),
                child: const Icon(
                  LucideIcons.shield,
                  size: 20,
                  color: SokoniColors.forest,
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Text(
                  'Safe Pay protection',
                  style: SokoniText.body(
                    size: 16,
                    weight: FontWeight.w700,
                  ).copyWith(color: SokoniColors.surface),
                ),
              ),
            ],
          ),
          const SizedBox(height: 16),
          for (final point in points) ...[
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Padding(
                  padding: EdgeInsets.only(top: 2),
                  child: Icon(
                    LucideIcons.check,
                    size: 16,
                    color: SokoniColors.lime,
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: Text(
                    point,
                    style: SokoniText.small().copyWith(
                      color: const Color(0xFFD5DED9),
                      height: 1.45,
                    ),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 8),
          ],
        ],
      ),
    );
  }
}

class _InfoCard extends StatelessWidget {
  const _InfoCard({
    required this.icon,
    required this.title,
    required this.body,
  });

  final IconData icon;
  final String title;
  final String body;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        color: SokoniColors.surface,
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: SokoniColors.outline),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            width: 40,
            height: 40,
            alignment: Alignment.center,
            decoration: const BoxDecoration(
              color: SokoniColors.lime,
              shape: BoxShape.circle,
            ),
            child: Icon(icon, size: 19, color: SokoniColors.forest),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  title,
                  style: SokoniText.body(size: 15, weight: FontWeight.w600),
                ),
                const SizedBox(height: 4),
                Text(body, style: SokoniText.small().copyWith(height: 1.45)),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

/// Shown when the item cannot be bought right now. Reserved means another buyer is in checkout.
class _StatusBanner extends StatelessWidget {
  const _StatusBanner({required this.status});

  final String status;

  @override
  Widget build(BuildContext context) {
    final sold = status == 'SOLD';
    final text = sold
        ? 'This item has sold.'
        : 'Reserved. Another buyer is completing checkout.';
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
      decoration: BoxDecoration(
        color: sold ? SokoniColors.dangerSoft : const Color(0xFFF0F9DC),
        borderRadius: BorderRadius.circular(14),
      ),
      child: Row(
        children: [
          Icon(
            sold ? LucideIcons.circleAlert : LucideIcons.clock,
            size: 18,
            color: sold ? SokoniColors.danger : SokoniColors.forest,
          ),
          const SizedBox(width: 10),
          Expanded(
            child: Text(
              text,
              style: SokoniText.small(
                color: SokoniColors.ink,
              ).copyWith(fontWeight: FontWeight.w600),
            ),
          ),
        ],
      ),
    );
  }
}

class _SafePayBadge extends StatelessWidget {
  const _SafePayBadge();

  @override
  Widget build(BuildContext context) {
    return Container(
      height: 30,
      padding: const EdgeInsets.symmetric(horizontal: 12),
      decoration: BoxDecoration(
        color: SokoniColors.surface,
        border: Border.all(color: const Color(0xFFCFE3B8)),
        borderRadius: BorderRadius.circular(999),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          const Icon(LucideIcons.shield, size: 16, color: SokoniColors.moss),
          const SizedBox(width: 6),
          Text(
            'Safe Pay',
            style: SokoniText.body(
              size: 13,
              color: SokoniColors.moss,
              weight: FontWeight.w600,
            ),
          ),
        ],
      ),
    );
  }
}

class _DetailsSkeleton extends StatelessWidget {
  const _DetailsSkeleton();

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: EdgeInsets.zero,
      physics: const NeverScrollableScrollPhysics(),
      children: [
        const SkeletonBox(height: 400, radius: 0),
        Padding(
          padding: const EdgeInsets.fromLTRB(20, 24, 20, 0),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const SkeletonBox(width: 150, height: 12, radius: 6),
              const SizedBox(height: 12),
              const SkeletonBox(height: 22, radius: 8),
              const SizedBox(height: 14),
              const SkeletonBox(width: 160, height: 28, radius: 8),
              const SizedBox(height: 24),
              const SkeletonBox(height: 78, radius: 20),
              const SizedBox(height: 26),
              const SkeletonBox(height: 180, radius: 22),
            ],
          ),
        ),
      ],
    );
  }
}

/// Fixed bottom bar: message, make offer and buy now. Actions are disabled when the item is not available.
/// The owner sees Manage advert instead.
class _ActionBar extends StatelessWidget {
  const _ActionBar({
    required this.listing,
    required this.onMessage,
    required this.onMakeOffer,
    required this.onBuy,
    required this.onManage,
  });

  final Listing listing;
  final VoidCallback onMessage;
  final VoidCallback onMakeOffer;
  final VoidCallback onBuy;
  final VoidCallback onManage;

  @override
  Widget build(BuildContext context) {
    final owner = listing.isOwner;
    final active = listing.isActive;
    return Container(
      padding: const EdgeInsets.fromLTRB(20, 14, 20, 28),
      decoration: const BoxDecoration(
        color: SokoniColors.surface,
        borderRadius: BorderRadius.vertical(top: Radius.circular(28)),
        boxShadow: [
          BoxShadow(
            color: Color(0x14000000),
            blurRadius: 30,
            offset: Offset(0, -10),
          ),
        ],
      ),
      child: owner
          ? PrimaryButton(label: 'Manage advert', onPressed: onManage)
          : Row(
              children: [
                IconCircleButton(
                  icon: LucideIcons.messageCircle,
                  semanticLabel: 'Message seller',
                  size: 54,
                  borderColor: SokoniColors.outline,
                  onTap: active ? onMessage : null,
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: GhostButton(
                    label: 'Make offer',
                    onPressed: active ? onMakeOffer : null,
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: PrimaryButton(
                    label: 'Buy now',
                    labelColor: SokoniColors.lime,
                    onPressed: active ? onBuy : null,
                  ),
                ),
              ],
            ),
    );
  }
}
