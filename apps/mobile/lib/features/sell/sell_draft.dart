import 'dart:typed_data';

import 'package:flutter/foundation.dart' show ChangeNotifier;

import '../../data/design_samples.dart';
import '../../data/models.dart';

/// One photo picked for a listing. Bytes are kept in memory until the listing is created.
class DraftPhoto {
  const DraftPhoto({required this.bytes, required this.filename});
  final Uint8List bytes;
  final String filename;
}

/// What the seller has entered across the five sell steps. Lives in memory until the listing is saved or published.
class SellDraft extends ChangeNotifier {
  final List<DraftPhoto> photos = [];
  String title = '';
  String description = '';
  Category? category;
  Option? condition;
  int priceNaira = 0;
  int weightGrams = 0;
  String parcelSize = 'SMALL';
  Address? pickup;

  /// Offer settings from the price step. Kept on this device until the API supports them.
  bool acceptOffers = true;
  int autoDeclineNaira = sampleAutoDeclineNaira;

  /// Set once a draft has been saved to the server, so a second save updates it instead of creating another.
  String? savedListingId;

  bool get hasContent =>
      photos.isNotEmpty || title.isNotEmpty || priceNaira > 0;

  void update(void Function(SellDraft draft) change) {
    change(this);
    notifyListeners();
  }

  void reset() {
    photos.clear();
    title = '';
    description = '';
    category = null;
    condition = null;
    priceNaira = 0;
    weightGrams = 0;
    parcelSize = 'SMALL';
    pickup = null;
    acceptOffers = true;
    autoDeclineNaira = sampleAutoDeclineNaira;
    savedListingId = null;
    notifyListeners();
  }

  /// The body for POST /listings and PATCH /listings/:id. The state comes from the pickup address.
  Map<String, Object?> toListingBody({required Catalogue catalogue}) => {
    'title': title,
    'description': description,
    'categoryId': category!.id,
    'conditionId': condition!.id,
    'priceKobo': priceNaira * 100,
    'weightGrams': weightGrams,
    'parcelSize': parcelSize,
    'state': pickup?.state ?? 'Lagos',
  };
}
