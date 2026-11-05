import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:go_router/go_router.dart';
import 'package:provider/provider.dart';

import '../../app/theme.dart';
import '../../core/api_context.dart';
import '../../core/async_view.dart';
import '../../data/models.dart';
import '../../shared/form_widgets.dart';
import '../../shared/widgets.dart';
import 'sell_draft.dart';
import 'sell_scaffold.dart';

/// Step 2: title, category, condition and description.
class SellDetailsScreen extends StatelessWidget {
  const SellDetailsScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return AsyncView<Catalogue>(
      load: () => context.api.catalogue(),
      builder: (context, catalogue, _) => _Details(catalogue: catalogue),
    );
  }
}

class _Details extends StatefulWidget {
  const _Details({required this.catalogue});

  final Catalogue catalogue;

  @override
  State<_Details> createState() => _DetailsState();
}

class _DetailsState extends State<_Details> {
  late final SellDraft _draft = context.read<SellDraft>();
  late final _title = TextEditingController(text: _draft.title);
  late final _description = TextEditingController(text: _draft.description);
  String? _error;

  @override
  void dispose() {
    _title.dispose();
    _description.dispose();
    super.dispose();
  }

  void _continue() {
    final title = _title.text.trim();
    final description = _description.text.trim();
    if (title.length < 3) {
      setState(() => _error = 'Give the item a title of at least 3 characters');
      return;
    }
    if (_draft.category == null) {
      setState(() => _error = 'Choose a category');
      return;
    }
    if (_draft.condition == null) {
      setState(() => _error = 'Choose a condition');
      return;
    }
    if (description.length < 10) {
      setState(() => _error = 'Describe the item in at least 10 characters');
      return;
    }
    _draft.update((d) {
      d.title = title;
      d.description = description;
    });
    context.push('/sell/price');
  }

  Future<void> _chooseCategory() async {
    final picked = await showModalBottomSheet<Category>(
      context: context,
      backgroundColor: SokoniColors.surface,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(28)),
      ),
      builder: (sheetContext) => SafeArea(
        child: ListView(
          shrinkWrap: true,
          padding: const EdgeInsets.fromLTRB(20, 16, 20, 24),
          children: [
            Text('Category', style: SokoniText.h2(size: 20)),
            const SizedBox(height: 12),
            for (final category in widget.catalogue.leafCategories)
              ListTile(
                contentPadding: EdgeInsets.zero,
                title: Text(category.name, style: SokoniText.body(size: 15)),
                trailing: _draft.category?.id == category.id
                    ? const Icon(LucideIcons.check, color: SokoniColors.moss)
                    : null,
                onTap: () => Navigator.of(sheetContext).pop(category),
              ),
          ],
        ),
      ),
    );
    if (picked != null && mounted) {
      setState(() => _draft.update((d) => d.category = picked));
    }
  }

  @override
  Widget build(BuildContext context) {
    final conditions = widget.catalogue.conditions;
    final category = _draft.category;
    return SellScaffold(
      step: 2,
      stepLabel: 'Step 2 of 5 · Details',
      footer: PrimaryButton(label: 'Continue', onPressed: _continue),
      children: [
        Text('Tell us about it', style: SokoniText.title(size: 26)),
        const SizedBox(height: 18),
        SokoniTextField(
          controller: _title,
          label: 'Title',
          hint: 'e.g. Apple MacBook Air 2025 M4',
        ),
        const SizedBox(height: 18),
        const FieldLabel('Category'),
        const SizedBox(height: 8),
        GestureDetector(
          onTap: _chooseCategory,
          child: Container(
            height: 48,
            padding: const EdgeInsets.symmetric(horizontal: 16),
            alignment: Alignment.centerLeft,
            decoration: BoxDecoration(
              color: SokoniColors.surface,
              borderRadius: BorderRadius.circular(16),
            ),
            child: Row(
              children: [
                Expanded(
                  child: Text(
                    category == null
                        ? 'Choose a category'
                        : (category.parentId == null
                              ? category.name
                              : category.name),
                    style: SokoniText.body(
                      size: 15,
                      color: category == null
                          ? SokoniColors.muted
                          : SokoniColors.ink,
                    ),
                  ),
                ),
                Text('Change', style: SokoniText.link()),
              ],
            ),
          ),
        ),
        const SizedBox(height: 18),
        const FieldLabel('Condition'),
        const SizedBox(height: 8),
        Wrap(
          spacing: 8,
          runSpacing: 8,
          children: [
            for (final condition in conditions)
              SokoniChip(
                label: condition.name,
                selected: _draft.condition?.id == condition.id,
                onTap: () => setState(
                  () => _draft.update((d) => d.condition = condition),
                ),
              ),
          ],
        ),
        const SizedBox(height: 18),
        SokoniTextField(
          controller: _description,
          label: 'Description',
          hint: 'Age, wear, what is included',
          maxLines: 5,
        ),
        if (_error != null) ...[
          const SizedBox(height: 12),
          Text(_error!, style: SokoniText.small(color: SokoniColors.danger)),
        ],
      ],
    );
  }
}
