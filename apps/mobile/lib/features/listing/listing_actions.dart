import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../app/theme.dart';
import '../../core/api_client.dart';
import '../../core/api_context.dart';
import '../../data/models.dart';
import '../../shared/format.dart';
import '../../shared/widgets.dart';

/// The buyer's accepted offer on this listing that has not turned into an order yet, if there is one.
Future<Offer?> acceptedOfferFor(BuildContext context, String listingId) async {
  try {
    final offers = await context.api.myOffers();
    for (final offer in offers) {
      if (offer.listingId == listingId && offer.isAccepted && !offer.hasOrder) {
        return offer;
      }
    }
  } on ApiException {
    return null;
  }
  return null;
}

/// Seller actions on one of their own listings. Returns true when something changed.
Future<bool?> showAdvertActions(BuildContext context, Listing listing) {
  return showModalBottomSheet<bool>(
    context: context,
    backgroundColor: SokoniColors.surface,
    isScrollControlled: true,
    builder: (sheetContext) => SafeArea(
      child: Padding(
        padding: const EdgeInsets.fromLTRB(22, 18, 22, 22),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text(
              listing.title,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w600),
            ),
            const SizedBox(height: 4),
            Text(
              formatKobo(listing.priceKobo),
              style: const TextStyle(color: SokoniColors.muted),
            ),
            const SizedBox(height: 18),
            _ActionRow(
              icon: LucideIcons.tag,
              label: 'View offers',
              onTap: () {
                Navigator.of(sheetContext).pop(null);
                _showOffers(context, listing);
              },
            ),
            if (listing.status == 'ACTIVE' ||
                listing.status == 'HIDDEN' ||
                listing.status == 'DRAFT')
              _ActionRow(
                icon: listing.status == 'HIDDEN'
                    ? LucideIcons.eye
                    : LucideIcons.eyeOff,
                label: listing.status == 'HIDDEN'
                    ? 'Show advert again'
                    : 'Hide advert',
                onTap: () => _run(sheetContext, () async {
                  if (listing.status == 'HIDDEN') {
                    await context.api.publishListing(listing.id);
                  } else {
                    await context.api.hideListing(listing.id);
                  }
                }),
              ),
            if (listing.status != 'RESERVED' && listing.status != 'SOLD')
              _ActionRow(
                icon: LucideIcons.trash2,
                label: 'Remove advert',
                color: SokoniColors.danger,
                onTap: () => _run(
                  sheetContext,
                  () => context.api.deleteListing(listing.id),
                ),
              ),
          ],
        ),
      ),
    ),
  );
}

Future<void> _run(BuildContext context, Future<void> Function() action) async {
  final navigator = Navigator.of(context);
  final messenger = ScaffoldMessenger.of(context);
  try {
    await action();
    navigator.pop(true);
  } on ApiException catch (error) {
    messenger.showSnackBar(SnackBar(content: Text(error.message)));
  }
}

void _showOffers(BuildContext context, Listing listing) {
  showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    backgroundColor: SokoniColors.surface,
    builder: (_) => _OffersSheet(listing: listing),
  );
}

class _ActionRow extends StatelessWidget {
  const _ActionRow({
    required this.icon,
    required this.label,
    required this.onTap,
    this.color = SokoniColors.ink,
  });

  final IconData icon;
  final String label;
  final VoidCallback onTap;
  final Color color;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: 14),
        child: Row(
          children: [
            Icon(icon, color: color),
            const SizedBox(width: 14),
            Text(
              label,
              style: TextStyle(
                fontSize: 15,
                color: color,
                fontWeight: FontWeight.w500,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _OffersSheet extends StatefulWidget {
  const _OffersSheet({required this.listing});

  final Listing listing;

  @override
  State<_OffersSheet> createState() => _OffersSheetState();
}

class _OffersSheetState extends State<_OffersSheet> {
  late Future<List<Offer>> _offers = context.api.offersOn(widget.listing.id);
  String? _error;

  Future<void> _act(Future<Offer> Function() action) async {
    setState(() => _error = null);
    try {
      await action();
      setState(() => _offers = context.api.offersOn(widget.listing.id));
    } on ApiException catch (error) {
      setState(() => _error = error.message);
    }
  }

  @override
  Widget build(BuildContext context) {
    return SafeArea(
      child: ConstrainedBox(
        constraints: BoxConstraints(
          maxHeight: MediaQuery.sizeOf(context).height * 0.7,
        ),
        child: Padding(
          padding: const EdgeInsets.fromLTRB(22, 18, 22, 22),
          child: FutureBuilder<List<Offer>>(
            future: _offers,
            builder: (context, snapshot) {
              if (snapshot.connectionState != ConnectionState.done) {
                return const Center(
                  child: CircularProgressIndicator(color: SokoniColors.moss),
                );
              }
              final offers = snapshot.data ?? const <Offer>[];
              return Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const PageTitle('Offers', size: 22),
                  const SizedBox(height: 14),
                  if (offers.isEmpty)
                    const Padding(
                      padding: EdgeInsets.symmetric(vertical: 24),
                      child: Text(
                        'No offers yet.',
                        style: TextStyle(color: SokoniColors.muted),
                      ),
                    )
                  else
                    Flexible(
                      child: ListView(
                        shrinkWrap: true,
                        children: [
                          for (final offer in offers)
                            Padding(
                              padding: const EdgeInsets.only(bottom: 12),
                              child: SokoniCard(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Row(
                                      children: [
                                        Expanded(
                                          child: Text(
                                            offer.buyerName,
                                            style: const TextStyle(
                                              fontWeight: FontWeight.w600,
                                            ),
                                          ),
                                        ),
                                        Text(
                                          _statusLabel(offer.status),
                                          style: const TextStyle(
                                            fontSize: 12,
                                            color: SokoniColors.muted,
                                          ),
                                        ),
                                      ],
                                    ),
                                    const SizedBox(height: 4),
                                    Text(
                                      formatKobo(offer.amountKobo),
                                      style: const TextStyle(
                                        fontSize: 18,
                                        fontWeight: FontWeight.w700,
                                      ),
                                    ),
                                    if (offer.isPending) ...[
                                      const SizedBox(height: 12),
                                      Row(
                                        children: [
                                          Expanded(
                                            child: GhostButton(
                                              label: 'Decline',
                                              onPressed: () => _act(
                                                () => context.api.declineOffer(
                                                  offer.id,
                                                ),
                                              ),
                                            ),
                                          ),
                                          const SizedBox(width: 10),
                                          Expanded(
                                            child: PrimaryButton(
                                              label: 'Accept',
                                              onPressed: () => _act(
                                                () => context.api.acceptOffer(
                                                  offer.id,
                                                ),
                                              ),
                                            ),
                                          ),
                                        ],
                                      ),
                                    ],
                                  ],
                                ),
                              ),
                            ),
                        ],
                      ),
                    ),
                  if (_error != null) ...[
                    const SizedBox(height: 10),
                    Text(
                      _error!,
                      style: const TextStyle(color: SokoniColors.danger),
                    ),
                  ],
                ],
              );
            },
          ),
        ),
      ),
    );
  }

  static String _statusLabel(String status) => switch (status) {
    'PENDING' => 'Waiting',
    'ACCEPTED' => 'Accepted',
    'DECLINED' => 'Declined',
    'WITHDRAWN' => 'Withdrawn',
    _ => status,
  };
}
