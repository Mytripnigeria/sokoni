import 'package:flutter/material.dart';

import '../../app/theme.dart';
import '../../data/design_samples.dart';
import '../../data/models.dart';
import '../../shared/widgets.dart';

/// What the user picked in the filters sheet. Category, condition, price and sort are sent to GET /listings.
class SearchFilters {
  const SearchFilters({
    this.categoryId,
    this.conditionId,
    this.minPriceKobo,
    this.maxPriceKobo,
    this.sort = 'newest',
  });

  final String? categoryId;
  final String? conditionId;
  final int? minPriceKobo;
  final int? maxPriceKobo;
  final String sort;

  SearchFilters copyWith({
    String? categoryId,
    String? conditionId,
    int? minPriceKobo,
    int? maxPriceKobo,
    String? sort,
    bool clearCategory = false,
    bool clearCondition = false,
    bool clearMin = false,
    bool clearMax = false,
  }) => SearchFilters(
    categoryId: clearCategory ? null : (categoryId ?? this.categoryId),
    conditionId: clearCondition ? null : (conditionId ?? this.conditionId),
    minPriceKobo: clearMin ? null : (minPriceKobo ?? this.minPriceKobo),
    maxPriceKobo: clearMax ? null : (maxPriceKobo ?? this.maxPriceKobo),
    sort: sort ?? this.sort,
  );

  bool get isActive =>
      categoryId != null ||
      conditionId != null ||
      minPriceKobo != null ||
      maxPriceKobo != null ||
      sort != 'newest';
}

/// Filters open as a sheet that covers everything below a 110px gap, over a 45% scrim, as in the design.
Future<SearchFilters?> showSearchFilters(
  BuildContext context,
  Catalogue catalogue,
  SearchFilters current,
) {
  return showModalBottomSheet<SearchFilters>(
    context: context,
    isScrollControlled: true,
    backgroundColor: Colors.transparent,
    barrierColor: const Color(0x7316201C),
    builder: (sheetContext) {
      final height = MediaQuery.sizeOf(sheetContext).height - 110;
      return Container(
        height: height,
        decoration: const BoxDecoration(
          color: SokoniColors.surface,
          borderRadius: BorderRadius.vertical(top: Radius.circular(28)),
        ),
        child: _FiltersSheet(catalogue: catalogue, initial: current),
      );
    },
  );
}

class _FiltersSheet extends StatefulWidget {
  const _FiltersSheet({required this.catalogue, required this.initial});

  final Catalogue catalogue;
  final SearchFilters initial;

  @override
  State<_FiltersSheet> createState() => _FiltersSheetState();
}

class _FiltersSheetState extends State<_FiltersSheet> {
  late SearchFilters _filters = widget.initial;
  late final _min = TextEditingController(
    text: _naira(widget.initial.minPriceKobo),
  );
  late final _max = TextEditingController(
    text: _naira(widget.initial.maxPriceKobo),
  );
  bool _safePayOnly = true;
  bool _courier = false;
  String _location = sampleLocationOptions.first;

  static String _naira(int? kobo) =>
      kobo == null ? '' : (kobo ~/ 100).toString();

  @override
  void dispose() {
    _min.dispose();
    _max.dispose();
    super.dispose();
  }

  void _apply() {
    final min = int.tryParse(_min.text.replaceAll(',', '').trim());
    final max = int.tryParse(_max.text.replaceAll(',', '').trim());
    Navigator.of(context).pop(
      _filters.copyWith(
        minPriceKobo: min == null ? null : min * 100,
        maxPriceKobo: max == null ? null : max * 100,
        clearMin: min == null,
        clearMax: max == null,
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final categories = widget.catalogue.leafCategories;
    final conditions = widget.catalogue.conditions;
    return SafeArea(
      top: false,
      child: Padding(
        padding: const EdgeInsets.fromLTRB(20, 12, 20, 24),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Center(
              child: Container(
                width: 40,
                height: 5,
                decoration: BoxDecoration(
                  color: SokoniColors.outline,
                  borderRadius: BorderRadius.circular(3),
                ),
              ),
            ),
            const SizedBox(height: 14),
            Row(
              children: [
                GestureDetector(
                  onTap: () => Navigator.of(context).pop(),
                  child: Text(
                    'Close',
                    style: SokoniText.body(
                      size: 14,
                      color: SokoniColors.muted,
                      weight: FontWeight.w500,
                    ),
                  ),
                ),
                Expanded(
                  child: Center(
                    child: Text('Filters', style: SokoniText.h2(size: 20)),
                  ),
                ),
                GestureDetector(
                  onTap: () => setState(() {
                    _filters = const SearchFilters();
                    _min.clear();
                    _max.clear();
                    _safePayOnly = true;
                    _courier = false;
                    _location = sampleLocationOptions.first;
                  }),
                  child: Text('Reset', style: SokoniText.link()),
                ),
              ],
            ),
            const SizedBox(height: 20),
            Expanded(
              child: ListView(
                padding: EdgeInsets.zero,
                children: [
                  _Section(
                    title: 'Category',
                    children: [
                      SokoniChip(
                        label: 'All',
                        selected: _filters.categoryId == null,
                        onTap: () => setState(
                          () =>
                              _filters = _filters.copyWith(clearCategory: true),
                        ),
                      ),
                      for (final category in categories)
                        SokoniChip(
                          label: category.name,
                          selected: _filters.categoryId == category.id,
                          onTap: () => setState(
                            () => _filters = _filters.copyWith(
                              categoryId: category.id,
                            ),
                          ),
                        ),
                    ],
                  ),
                  const SizedBox(height: 22),
                  _Section(
                    title: 'Price',
                    extra: Row(
                      children: [
                        Expanded(
                          child: _PriceField(controller: _min, hint: '₦ Min'),
                        ),
                        const SizedBox(width: 10),
                        Expanded(
                          child: _PriceField(controller: _max, hint: '₦ Max'),
                        ),
                      ],
                    ),
                    children: const [],
                  ),
                  const SizedBox(height: 22),
                  _Section(
                    title: 'Condition',
                    children: [
                      SokoniChip(
                        label: 'Any',
                        selected: _filters.conditionId == null,
                        onTap: () => setState(
                          () => _filters = _filters.copyWith(
                            clearCondition: true,
                          ),
                        ),
                      ),
                      for (final condition in conditions)
                        SokoniChip(
                          label: condition.name,
                          selected: _filters.conditionId == condition.id,
                          onTap: () => setState(
                            () => _filters = _filters.copyWith(
                              conditionId: condition.id,
                            ),
                          ),
                        ),
                    ],
                  ),
                  const SizedBox(height: 22),
                  _Section(
                    title: 'Location',
                    children: [
                      for (final option in sampleLocationOptions)
                        SokoniChip(
                          label: option,
                          selected: _location == option,
                          onTap: () => setState(() => _location = option),
                        ),
                    ],
                  ),
                  const SizedBox(height: 22),
                  _ToggleRow(
                    title: 'Safe Pay only',
                    subtitle: 'Show items you can buy with Safe Pay',
                    value: _safePayOnly,
                    onChanged: (v) => setState(() => _safePayOnly = v),
                  ),
                  const SizedBox(height: 16),
                  _ToggleRow(
                    title: 'Courier delivery',
                    subtitle: 'Sellers who ship with Sokoni fulfilment',
                    value: _courier,
                    onChanged: (v) => setState(() => _courier = v),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 12),
            PrimaryButton(label: 'Show results', onPressed: _apply),
          ],
        ),
      ),
    );
  }
}

class _Section extends StatelessWidget {
  const _Section({required this.title, required this.children, this.extra});

  final String title;
  final List<Widget> children;
  final Widget? extra;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(title, style: SokoniText.h3()),
        const SizedBox(height: 10),
        if (children.isNotEmpty)
          Wrap(spacing: 8, runSpacing: 8, children: children),
        ?extra,
      ],
    );
  }
}

class _PriceField extends StatelessWidget {
  const _PriceField({required this.controller, required this.hint});

  final TextEditingController controller;
  final String hint;

  @override
  Widget build(BuildContext context) {
    return Container(
      height: 48,
      padding: const EdgeInsets.symmetric(horizontal: 14),
      decoration: BoxDecoration(
        color: SokoniColors.surface,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: SokoniColors.outline),
      ),
      child: TextField(
        controller: controller,
        keyboardType: TextInputType.number,
        style: SokoniText.body(size: 15),
        decoration: InputDecoration(
          border: InputBorder.none,
          isDense: true,
          hintText: hint,
          hintStyle: SokoniText.body(size: 15, color: SokoniColors.muted),
        ),
      ),
    );
  }
}

class _ToggleRow extends StatelessWidget {
  const _ToggleRow({
    required this.title,
    required this.subtitle,
    required this.value,
    required this.onChanged,
  });

  final String title;
  final String subtitle;
  final bool value;
  final ValueChanged<bool> onChanged;

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                title,
                style: SokoniText.body(size: 15, weight: FontWeight.w500),
              ),
              Text(subtitle, style: SokoniText.small()),
            ],
          ),
        ),
        Switch(
          value: value,
          onChanged: onChanged,
          activeThumbColor: SokoniColors.surface,
          activeTrackColor: SokoniColors.moss,
          inactiveThumbColor: SokoniColors.surface,
          inactiveTrackColor: SokoniColors.outline,
        ),
      ],
    );
  }
}
