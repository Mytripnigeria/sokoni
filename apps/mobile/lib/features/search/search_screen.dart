import 'dart:async';

import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:go_router/go_router.dart';
import 'package:provider/provider.dart';

import '../../app/theme.dart';
import '../../core/api_client.dart';
import '../../core/api_context.dart';
import '../../core/location.dart';
import '../../core/async_view.dart';
import '../../data/models.dart';
import '../../shared/format.dart';
import '../../shared/listing_photo.dart';
import '../../shared/widgets.dart';
import 'search_filters.dart';

/// Search results in the design's grid. Filters open as a sheet; results load a page at a time.
class SearchScreen extends StatefulWidget {
  const SearchScreen({super.key, this.categoryId});

  final String? categoryId;

  @override
  State<SearchScreen> createState() => _SearchScreenState();
}

class _SearchScreenState extends State<SearchScreen> {
  final _query = TextEditingController();
  Timer? _debounce;
  late SearchFilters _filters = SearchFilters(categoryId: widget.categoryId);
  late Future<Catalogue> _catalogue;

  final List<Listing> _items = [];
  String? _nextCursor;
  bool _loading = false;
  bool _loaded = false;
  String? _error;
  int _generation = 0;
  bool _nearMe = true;

  static const _sortLabels = {
    'newest': 'Relevance',
    'price_asc': 'Price: low to high',
    'price_desc': 'Price: high to low',
  };

  @override
  void initState() {
    super.initState();
    _catalogue = context.api.catalogue();
    _search(reset: true);
  }

  @override
  void dispose() {
    _debounce?.cancel();
    _query.dispose();
    super.dispose();
  }

  void _onQueryChanged(String _) {
    _debounce?.cancel();
    _debounce = Timer(
      const Duration(milliseconds: 350),
      () => _search(reset: true),
    );
  }

  Future<void> _search({required bool reset}) async {
    final generation = reset ? ++_generation : _generation;
    if (!reset && (_nextCursor == null || _loading)) return;
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final page = await context.api.searchListings(
        query: _query.text.trim(),
        categoryId: _filters.categoryId,
        conditionId: _filters.conditionId,
        state: _nearMe ? context.read<LocationController>().state : null,
        minPriceKobo: _filters.minPriceKobo,
        maxPriceKobo: _filters.maxPriceKobo,
        sort: _filters.sort,
        cursor: reset ? null : _nextCursor,
      );
      if (!mounted || generation != _generation) return;
      setState(() {
        if (reset) _items.clear();
        _items.addAll(page.items);
        _nextCursor = page.nextCursor;
        _loaded = true;
      });
    } on ApiException catch (error) {
      if (mounted && generation == _generation) {
        setState(() => _error = error.message);
      }
    } catch (error) {
      if (mounted && generation == _generation) {
        setState(() => _error = errorMessage(error));
      }
    } finally {
      if (mounted && generation == _generation) {
        setState(() => _loading = false);
      }
    }
  }

  Future<void> _openFilters(Catalogue catalogue) async {
    final picked = await showSearchFilters(context, catalogue, _filters);
    if (picked == null || !mounted) return;
    setState(() => _filters = picked);
    await _search(reset: true);
  }

  void _cycleSort() {
    const order = ['newest', 'price_asc', 'price_desc'];
    final next = order[(order.indexOf(_filters.sort) + 1) % order.length];
    setState(() => _filters = _filters.copyWith(sort: next));
    _search(reset: true);
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: SafeArea(
        bottom: false,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(20, 12, 20, 0),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                children: [
                  IconCircleButton(
                    icon: LucideIcons.chevronLeft,
                    semanticLabel: 'Back',
                    onTap: () =>
                        context.canPop() ? context.pop() : context.go('/home'),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Container(
                      height: 48,
                      padding: const EdgeInsets.symmetric(horizontal: 16),
                      decoration: BoxDecoration(
                        color: SokoniColors.surface,
                        borderRadius: BorderRadius.circular(999),
                        border: Border.all(
                          color: SokoniColors.forest,
                          width: 1.5,
                        ),
                      ),
                      child: Row(
                        children: [
                          const Icon(LucideIcons.search, size: 22),
                          const SizedBox(width: 10),
                          Expanded(
                            child: TextField(
                              controller: _query,
                              onChanged: _onQueryChanged,
                              textInputAction: TextInputAction.search,
                              onSubmitted: (_) => _search(reset: true),
                              style: SokoniText.body(size: 15),
                              decoration: const InputDecoration(
                                border: InputBorder.none,
                                isDense: true,
                                hintText: 'Search for anything',
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                  const SizedBox(width: 10),
                  FutureBuilder<Catalogue>(
                    future: _catalogue,
                    builder: (context, snapshot) => IconCircleButton(
                      icon: LucideIcons.slidersHorizontal,
                      semanticLabel: 'Filters',
                      onTap: snapshot.hasData
                          ? () => _openFilters(snapshot.data!)
                          : null,
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 16),
              HorizontalChipRow(
                children: [
                  SokoniChip(
                    label: 'Near me',
                    selected: _nearMe,
                    onTap: () {
                      setState(() => _nearMe = !_nearMe);
                      _search(reset: true);
                    },
                  ),
                  SokoniChip(label: 'Safe Pay', onTap: () {}),
                  SokoniChip(label: 'Under ₦1m', onTap: () {}),
                  SokoniChip(label: 'Used', onTap: () {}),
                ],
              ),
              const SizedBox(height: 20),
              Row(
                children: [
                  Expanded(
                    child: Text(
                      _loaded
                          ? (_items.isEmpty
                                ? 'No results'
                                : '${_items.length}${_nextCursor != null ? '+' : ''} results${_query.text.trim().isEmpty ? '' : ' for “${_query.text.trim()}”'}')
                          : 'Searching…',
                      style: SokoniText.body(
                        size: 14,
                        color: SokoniColors.body,
                      ),
                    ),
                  ),
                  GestureDetector(
                    onTap: _cycleSort,
                    child: Text(
                      'Sort: ${_sortLabels[_filters.sort]}',
                      style: SokoniText.link(),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 14),
              Expanded(child: _results()),
            ],
          ),
        ),
      ),
    );
  }

  Widget _results() {
    if (_error != null && _items.isEmpty) {
      return ErrorState(message: _error!, onRetry: () => _search(reset: true));
    }
    if (!_loaded && _loading) {
      return const Center(
        child: CircularProgressIndicator(color: SokoniColors.moss),
      );
    }
    return NotificationListener<ScrollNotification>(
      onNotification: (notification) {
        if (notification.metrics.pixels >
            notification.metrics.maxScrollExtent - 300) {
          _search(reset: false);
        }
        return false;
      },
      child: GridView.builder(
        padding: const EdgeInsets.only(bottom: 110),
        gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
          crossAxisCount: 2,
          mainAxisSpacing: 14,
          crossAxisSpacing: 14,
          childAspectRatio: 0.66,
        ),
        itemCount: _items.length,
        itemBuilder: (context, i) => _ResultCard(
          listing: _items[i],
          onTap: () => context.push('/listing/${_items[i].id}'),
        ),
      ),
    );
  }
}

/// Result tile from the design: photo with a heart, title, and price with the condition pill.
class _ResultCard extends StatelessWidget {
  const _ResultCard({required this.listing, required this.onTap});

  final Listing listing;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: onTap,
      behavior: HitTestBehavior.opaque,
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
                  child: Icon(
                    listing.favourited ? LucideIcons.heart : LucideIcons.heart,
                    size: 18,
                    color: listing.favourited
                        ? SokoniColors.moss
                        : SokoniColors.ink,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 8),
          Text(
            listing.title,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: SokoniText.body(size: 14, weight: FontWeight.w500),
          ),
          const SizedBox(height: 8),
          Row(
            children: [
              Expanded(
                child: Text(
                  formatKobo(listing.priceKobo),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: SokoniText.body(size: 16, weight: FontWeight.w700),
                ),
              ),
              ConditionPill(label: listing.condition),
            ],
          ),
        ],
      ),
    );
  }
}
