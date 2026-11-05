import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:go_router/go_router.dart';
import 'package:provider/provider.dart';

import '../../app/theme.dart';
import '../../core/api_client.dart';
import '../../core/api_context.dart';
import '../../data/models.dart';
import '../../shared/format.dart';
import '../../shared/widgets.dart';
import 'sell_draft.dart';
import 'sell_scaffold.dart';

/// Step 5: check everything, then publish, or save as a draft to finish later.
class SellReviewScreen extends StatefulWidget {
  const SellReviewScreen({super.key});

  @override
  State<SellReviewScreen> createState() => _SellReviewScreenState();
}

class _SellReviewScreenState extends State<SellReviewScreen> {
  bool _busy = false;
  String? _error;

  /// Creates the listing (or updates the saved draft), uploads photos not yet on the server, and returns its id.
  Future<String> _persist(
    SellDraft draft,
    Catalogue catalogue, {
    required bool publish,
  }) async {
    final api = context.api;
    final body = draft.toListingBody(catalogue: catalogue);
    final id = draft.savedListingId ?? (await api.createListing(body)).id;
    if (draft.savedListingId != null) await api.updateListing(id, body);
    draft.savedListingId = id;

    // Remove each photo as it lands, so a retry after a failed upload does not send it twice.
    while (draft.photos.isNotEmpty) {
      final photo = draft.photos.first;
      await api.uploadPhoto(id, bytes: photo.bytes, filename: photo.filename);
      draft.update((d) => d.photos.removeAt(0));
    }
    if (publish) await api.publishListing(id);
    return id;
  }

  Future<void> _run({
    required bool publish,
    required Catalogue catalogue,
  }) async {
    final draft = context.read<SellDraft>();
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final id = await _persist(draft, catalogue, publish: publish);
      if (!mounted) return;
      draft.reset();
      if (publish) {
        context.go('/sell/listed?id=$id');
      } else {
        context.go('/adverts');
      }
    } on ApiException catch (error) {
      if (mounted) setState(() => _error = error.message);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final draft = context.watch<SellDraft>();
    return FutureBuilder<Catalogue>(
      future: context.api.catalogue(),
      builder: (context, snapshot) {
        final catalogue = snapshot.data;
        final ready = catalogue != null && !_busy;
        return SellScaffold(
          step: 5,
          stepLabel: 'Step 5 of 5 · Review',
          completed: true,
          footer: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              PrimaryButton(
                label: _busy ? 'Publishing…' : 'Publish now',
                onPressed: ready
                    ? () => _run(publish: true, catalogue: catalogue)
                    : null,
              ),
              const SizedBox(height: 6),
              Center(
                child: GestureDetector(
                  onTap: ready
                      ? () => _run(publish: false, catalogue: catalogue)
                      : null,
                  child: Padding(
                    padding: const EdgeInsets.symmetric(vertical: 8),
                    child: Text(
                      'Save as draft',
                      style: SokoniText.link(size: 15),
                    ),
                  ),
                ),
              ),
            ],
          ),
          children: [
            Text('Looks good?', style: SokoniText.title(size: 26)),
            const SizedBox(height: 16),
            SokoniCard(
              padding: const EdgeInsets.all(12),
              radius: 22,
              child: Column(
                children: [
                  Stack(
                    children: [
                      ClipRRect(
                        borderRadius: BorderRadius.circular(16),
                        child: SizedBox(
                          height: 150,
                          width: double.infinity,
                          child: draft.photos.isEmpty
                              ? const ColoredBox(color: SokoniColors.photo)
                              : Image.memory(
                                  draft.photos.first.bytes,
                                  fit: BoxFit.cover,
                                ),
                        ),
                      ),
                      Positioned(
                        left: 10,
                        top: 10,
                        child: Container(
                          height: 26,
                          padding: const EdgeInsets.symmetric(horizontal: 10),
                          alignment: Alignment.center,
                          decoration: BoxDecoration(
                            color: SokoniColors.surface,
                            borderRadius: BorderRadius.circular(999),
                          ),
                          child: Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              const Icon(
                                LucideIcons.shield,
                                size: 14,
                                color: SokoniColors.moss,
                              ),
                              const SizedBox(width: 4),
                              Text(
                                'Safe Pay',
                                style: SokoniText.body(
                                  size: 12,
                                  color: SokoniColors.moss,
                                  weight: FontWeight.w600,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                    ],
                  ),
                  Padding(
                    padding: const EdgeInsets.fromLTRB(4, 12, 4, 4),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          draft.title,
                          style: SokoniText.body(
                            size: 15,
                            weight: FontWeight.w600,
                          ),
                        ),
                        const SizedBox(height: 4),
                        Row(
                          children: [
                            Expanded(
                              child: Text(
                                formatNaira(draft.priceNaira),
                                style: SokoniText.body(
                                  size: 18,
                                  weight: FontWeight.w700,
                                ),
                              ),
                            ),
                            Text(
                              draft.pickup?.city ?? '',
                              style: SokoniText.small(),
                            ),
                          ],
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 16),
            SokoniCard(
              padding: const EdgeInsets.symmetric(horizontal: 16),
              radius: 22,
              child: Column(
                children: [
                  _Row(label: 'Category', value: draft.category?.name ?? '—'),
                  _Row(label: 'Condition', value: draft.condition?.name ?? '—'),
                  _Row(
                    label: 'Parcel',
                    value:
                        '${draft.parcelSize.toLowerCase()} · ${draft.weightGrams} g',
                  ),
                  _Row(
                    label: 'Pickup',
                    value: draft.pickup == null
                        ? '—'
                        : '${draft.pickup!.label}, ${draft.pickup!.city}',
                  ),
                  _Row(
                    label: 'Photos',
                    value: '${draft.photos.length}',
                    last: true,
                  ),
                ],
              ),
            ),
            if (_error != null) ...[
              const SizedBox(height: 12),
              Text(
                _error!,
                style: SokoniText.small(color: SokoniColors.danger),
              ),
            ],
          ],
        );
      },
    );
  }
}

class _Row extends StatelessWidget {
  const _Row({required this.label, required this.value, this.last = false});

  final String label;
  final String value;
  final bool last;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(vertical: 11),
      decoration: BoxDecoration(
        border: last
            ? null
            : const Border(bottom: BorderSide(color: SokoniColors.line)),
      ),
      child: Row(
        children: [
          Text(
            label,
            style: SokoniText.body(size: 14, color: SokoniColors.muted),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Text(
              value,
              textAlign: TextAlign.right,
              style: SokoniText.body(size: 14, weight: FontWeight.w500),
            ),
          ),
        ],
      ),
    );
  }
}
