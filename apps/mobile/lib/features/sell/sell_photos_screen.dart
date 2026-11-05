import 'dart:typed_data';

import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:go_router/go_router.dart';
import 'package:image_picker/image_picker.dart';
import 'package:provider/provider.dart';

import '../../app/theme.dart';
import '../../shared/widgets.dart';
import 'sell_draft.dart';
import 'sell_scaffold.dart';

/// Step 1: photos. The cover is the first photo. Photos upload when the listing is saved or published.
class SellPhotosScreen extends StatelessWidget {
  const SellPhotosScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final draft = context.watch<SellDraft>();
    final photos = draft.photos;

    Future<void> pick() async {
      final sellDraft = context.read<SellDraft>();
      final files = await ImagePicker().pickMultiImage(
        limit: 12 - photos.length,
        imageQuality: 85,
      );
      if (files.isEmpty) return;
      final added = <DraftPhoto>[];
      for (final file in files) {
        added.add(
          DraftPhoto(bytes: await file.readAsBytes(), filename: file.name),
        );
      }
      sellDraft.update((d) => d.photos.addAll(added));
    }

    return SellScaffold(
      step: 1,
      stepLabel: 'Step 1 of 5 · Photos and video',
      footer: PrimaryButton(
        label: 'Continue',
        onPressed: photos.isEmpty ? null : () => context.push('/sell/details'),
      ),
      children: [
        Text('Add photos', style: SokoniText.title(size: 26)),
        const SizedBox(height: 6),
        Text(
          'Clear photos sell faster. Add at least 4 photos. The first one is the cover.',
          style: SokoniText.body(
            size: 14,
            color: SokoniColors.body,
          ).copyWith(height: 1.4),
        ),
        const SizedBox(height: 18),
        if (photos.isEmpty)
          GestureDetector(
            onTap: pick,
            child: Container(
              height: 270,
              alignment: Alignment.center,
              decoration: BoxDecoration(
                color: SokoniColors.surface,
                borderRadius: BorderRadius.circular(22),
                border: Border.all(color: SokoniColors.outline, width: 1.5),
              ),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  const Icon(
                    LucideIcons.imagePlus,
                    size: 36,
                    color: SokoniColors.forest,
                  ),
                  const SizedBox(height: 10),
                  Text(
                    'Choose photos',
                    style: SokoniText.body(size: 15, weight: FontWeight.w600),
                  ),
                ],
              ),
            ),
          )
        else ...[
          Stack(
            children: [
              ClipRRect(
                borderRadius: BorderRadius.circular(22),
                child: SizedBox(
                  height: 270,
                  width: double.infinity,
                  child: Image.memory(photos.first.bytes, fit: BoxFit.cover),
                ),
              ),
              Positioned(
                left: 12,
                top: 12,
                child: Container(
                  height: 26,
                  padding: const EdgeInsets.symmetric(horizontal: 10),
                  alignment: Alignment.center,
                  decoration: BoxDecoration(
                    color: SokoniColors.surface,
                    borderRadius: BorderRadius.circular(999),
                  ),
                  child: Text(
                    'Cover',
                    style: SokoniText.body(size: 12, weight: FontWeight.w600),
                  ),
                ),
              ),
              Positioned(
                right: 12,
                top: 12,
                child: Container(
                  width: 38,
                  height: 38,
                  alignment: Alignment.center,
                  decoration: const BoxDecoration(
                    color: SokoniColors.lime,
                    shape: BoxShape.circle,
                  ),
                  child: const Icon(
                    LucideIcons.pencil,
                    size: 18,
                    color: SokoniColors.forest,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          Wrap(
            spacing: 10,
            runSpacing: 10,
            children: [
              for (var i = 1; i < photos.length; i++)
                _Thumb(
                  bytes: photos[i].bytes,
                  onRemove: () => context.read<SellDraft>().update(
                    (d) => d.photos.removeAt(i),
                  ),
                ),
              if (photos.length < 12)
                Semantics(
                  button: true,
                  label: 'Add photo',
                  child: InkWell(
                    onTap: pick,
                    borderRadius: BorderRadius.circular(14),
                    child: Container(
                      width: 76,
                      height: 76,
                      alignment: Alignment.center,
                      decoration: BoxDecoration(
                        borderRadius: BorderRadius.circular(14),
                        border: Border.all(
                          color: const Color(0xFFA9AFA8),
                          width: 1.5,
                        ),
                      ),
                      child: const Icon(
                        LucideIcons.plus,
                        color: SokoniColors.forest,
                      ),
                    ),
                  ),
                ),
            ],
          ),
        ],
        const SizedBox(height: 22),
        Text(
          'Product video (optional)',
          style: SokoniText.body(size: 15, weight: FontWeight.w600),
        ),
        const SizedBox(height: 8),
        Container(
          height: 48,
          alignment: Alignment.centerLeft,
          padding: const EdgeInsets.symmetric(horizontal: 14),
          decoration: BoxDecoration(
            color: SokoniColors.surface,
            borderRadius: BorderRadius.circular(16),
          ),
          child: Text(
            'Link to a YouTube or Facebook video',
            style: SokoniText.body(size: 14, color: SokoniColors.muted),
          ),
        ),
      ],
    );
  }
}

class _Thumb extends StatelessWidget {
  const _Thumb({required this.bytes, required this.onRemove});

  final Uint8List bytes;
  final VoidCallback onRemove;

  @override
  Widget build(BuildContext context) {
    return Stack(
      clipBehavior: Clip.none,
      children: [
        ClipRRect(
          borderRadius: BorderRadius.circular(14),
          child: Image.memory(bytes, width: 76, height: 76, fit: BoxFit.cover),
        ),
        Positioned(
          top: -6,
          right: -6,
          child: GestureDetector(
            onTap: onRemove,
            child: Container(
              width: 22,
              height: 22,
              decoration: const BoxDecoration(
                color: SokoniColors.ink,
                shape: BoxShape.circle,
              ),
              child: const Icon(
                LucideIcons.x,
                size: 13,
                color: SokoniColors.surface,
              ),
            ),
          ),
        ),
      ],
    );
  }
}
