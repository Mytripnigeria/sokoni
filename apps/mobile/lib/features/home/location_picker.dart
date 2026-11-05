import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../app/theme.dart';
import '../../data/locations.dart';
import '../../shared/widgets.dart';

/// Picks the state the buyer browses in. Returns the chosen state, null for all of Nigeria, or is dismissed.
Future<({String? state})?> showLocationPicker(
  BuildContext context,
  String? current,
) {
  return showModalBottomSheet<({String? state})>(
    context: context,
    isScrollControlled: true,
    backgroundColor: Colors.transparent,
    barrierColor: SokoniColors.scrim,
    builder: (sheetContext) {
      final height = MediaQuery.sizeOf(sheetContext).height - 96;
      return Container(
        height: height,
        decoration: const BoxDecoration(
          color: SokoniColors.surface,
          borderRadius: BorderRadius.vertical(top: Radius.circular(28)),
        ),
        child: _LocationSheet(current: current),
      );
    },
  );
}

class _LocationSheet extends StatefulWidget {
  const _LocationSheet({required this.current});

  final String? current;

  @override
  State<_LocationSheet> createState() => _LocationSheetState();
}

class _LocationSheetState extends State<_LocationSheet> {
  final _search = TextEditingController();
  String _query = '';

  @override
  void dispose() {
    _search.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final filtered = nigerianStates
        .where(
          (s) =>
              s.toLowerCase().contains(_query.toLowerCase()) ||
              locationLabel(s).toLowerCase().contains(_query.toLowerCase()),
        )
        .toList();
    final showPopular = _query.isEmpty;
    return SafeArea(
      top: false,
      child: Padding(
        padding: const EdgeInsets.fromLTRB(20, 12, 20, 16),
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
            const SizedBox(height: 16),
            Row(
              children: [
                Expanded(
                  child: Text(
                    'Choose your location',
                    style: SokoniText.h2(size: 22),
                  ),
                ),
                IconCircleButton(
                  icon: LucideIcons.x,
                  semanticLabel: 'Close',
                  size: 40,
                  background: SokoniColors.chip,
                  onTap: () => Navigator.of(context).pop(),
                ),
              ],
            ),
            const SizedBox(height: 6),
            Text(
              'We show items nearest to this state first.',
              style: SokoniText.small(),
            ),
            const SizedBox(height: 16),
            Container(
              height: 48,
              padding: const EdgeInsets.symmetric(horizontal: 16),
              decoration: BoxDecoration(
                color: SokoniColors.background,
                borderRadius: BorderRadius.circular(999),
                border: Border.all(color: SokoniColors.outline),
              ),
              child: Row(
                children: [
                  const Icon(
                    LucideIcons.search,
                    size: 20,
                    color: SokoniColors.muted,
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: TextField(
                      controller: _search,
                      onChanged: (v) => setState(() => _query = v.trim()),
                      style: SokoniText.body(size: 15),
                      decoration: InputDecoration(
                        isDense: true,
                        border: InputBorder.none,
                        hintText: 'Search a state',
                        hintStyle: SokoniText.body(
                          size: 15,
                          color: SokoniColors.muted,
                        ),
                      ),
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 12),
            Expanded(
              child: ListView(
                padding: EdgeInsets.zero,
                children: [
                  _Option(
                    icon: LucideIcons.globe,
                    title: 'All of Nigeria',
                    subtitle: 'Items from every state',
                    selected: widget.current == null,
                    onTap: () => Navigator.of(context).pop((state: null)),
                  ),
                  if (showPopular) ...[
                    const SizedBox(height: 14),
                    Text('POPULAR', style: _eyebrow),
                    const SizedBox(height: 8),
                    for (final state in popularStates)
                      _Option(
                        icon: LucideIcons.mapPin,
                        title: locationLabel(state),
                        subtitle: 'Browse ${locationLabel(state)}',
                        selected: widget.current == state,
                        onTap: () => Navigator.of(context).pop((state: state)),
                      ),
                  ],
                  const SizedBox(height: 14),
                  Text('ALL STATES', style: _eyebrow),
                  const SizedBox(height: 8),
                  for (final state in filtered)
                    _Option(
                      icon: LucideIcons.mapPin,
                      title: locationLabel(state),
                      subtitle: 'Nigeria',
                      selected: widget.current == state,
                      onTap: () => Navigator.of(context).pop((state: state)),
                    ),
                  if (filtered.isEmpty)
                    Padding(
                      padding: const EdgeInsets.symmetric(vertical: 24),
                      child: Text(
                        'No state matches “$_query”.',
                        textAlign: TextAlign.center,
                        style: SokoniText.small(),
                      ),
                    ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  TextStyle get _eyebrow => SokoniText.body(
    size: 12,
    color: SokoniColors.muted,
    weight: FontWeight.w600,
  ).copyWith(letterSpacing: 0.96);
}

class _Option extends StatelessWidget {
  const _Option({
    required this.icon,
    required this.title,
    required this.subtitle,
    required this.selected,
    required this.onTap,
  });

  final IconData icon;
  final String title;
  final String subtitle;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 8),
      child: Material(
        color: selected ? SokoniColors.mint : SokoniColors.surface,
        borderRadius: BorderRadius.circular(18),
        child: InkWell(
          borderRadius: BorderRadius.circular(18),
          onTap: onTap,
          child: Container(
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(18),
              border: Border.all(
                color: selected ? SokoniColors.moss : SokoniColors.line,
                width: selected ? 1.5 : 1,
              ),
            ),
            child: Row(
              children: [
                Container(
                  width: 38,
                  height: 38,
                  alignment: Alignment.center,
                  decoration: BoxDecoration(
                    color: selected ? SokoniColors.moss : SokoniColors.chip,
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: Icon(
                    icon,
                    size: 18,
                    color: selected ? SokoniColors.surface : SokoniColors.body,
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        title,
                        style: SokoniText.body(
                          size: 15,
                          weight: FontWeight.w600,
                        ),
                      ),
                      Text(subtitle, style: SokoniText.small()),
                    ],
                  ),
                ),
                if (selected)
                  const Icon(
                    LucideIcons.circleCheck,
                    size: 20,
                    color: SokoniColors.moss,
                  ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
