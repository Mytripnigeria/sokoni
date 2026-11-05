/// Typed views of the Sokoni API responses. Money stays in kobo here. Screens format it with formatKobo.
library;

int _int(Object? v) => (v as num?)?.toInt() ?? 0;
String _str(Object? v) => (v as String?) ?? '';
String? _strOrNull(Object? v) => v as String?;
DateTime? _date(Object? v) =>
    v is String ? DateTime.tryParse(v)?.toLocal() : null;
List<Map<String, Object?>> _maps(Object? v) =>
    (v as List? ?? const []).cast<Map<String, Object?>>();

class SignInResult {
  const SignInResult({required this.accessToken});
  final String accessToken;

  factory SignInResult.fromJson(Map<String, Object?> json) =>
      SignInResult(accessToken: _str(json['accessToken']));
}

class Me {
  const Me({
    required this.id,
    required this.email,
    required this.fullName,
    required this.phone,
    required this.shopName,
    required this.pickupAddressId,
  });

  final String id;
  final String? email;
  final String? fullName;
  final String? phone;
  final String? shopName;
  final String? pickupAddressId;

  bool get hasPhone => phone != null && phone!.isNotEmpty;
  bool get hasShop => shopName != null && pickupAddressId != null;
  String get displayName => fullName ?? email ?? 'Sokoni user';

  factory Me.fromJson(Map<String, Object?> json) {
    final profile = json['sellerProfile'] as Map<String, Object?>?;
    return Me(
      id: _str(json['id']),
      email: _strOrNull(json['email']),
      fullName: _strOrNull(json['fullName']),
      phone: _strOrNull(json['phone']),
      shopName: profile?['shopName'] as String?,
      pickupAddressId: profile?['pickupAddressId'] as String?,
    );
  }
}

class Category {
  const Category({
    required this.id,
    required this.name,
    required this.parentId,
  });
  final String id;
  final String name;
  final String? parentId;
}

class Option {
  const Option({required this.id, required this.name});
  final String id;
  final String name;
}

class Catalogue {
  const Catalogue({
    required this.categories,
    required this.brands,
    required this.sizes,
    required this.conditions,
  });

  final List<Category> categories;
  final List<Option> brands;
  final List<Option> sizes;
  final List<Option> conditions;

  /// Sub-categories, the ones a listing is filed under, e.g. "Laptops".
  List<Category> get leafCategories =>
      categories.where((c) => c.parentId != null).toList()
        ..sort((a, b) => a.name.compareTo(b.name));

  Category? categoryNamed(String name) {
    for (final c in categories) {
      if (c.name == name) return c;
    }
    return null;
  }

  Option? conditionNamed(String name) {
    for (final c in conditions) {
      if (c.name == name) return c;
    }
    return null;
  }

  factory Catalogue.fromJson(Map<String, Object?> json) => Catalogue(
    categories: _maps(json['categories'])
        .map(
          (c) => Category(
            id: _str(c['id']),
            name: _str(c['name']),
            parentId: _strOrNull(c['parentId']),
          ),
        )
        .toList(),
    brands: _maps(
      json['brands'],
    ).map((b) => Option(id: _str(b['id']), name: _str(b['name']))).toList(),
    sizes: _maps(
      json['sizes'],
    ).map((s) => Option(id: _str(s['id']), name: _str(s['label']))).toList(),
    conditions: _maps(
      json['conditions'],
    ).map((c) => Option(id: _str(c['id']), name: _str(c['name']))).toList(),
  );
}

class Photo {
  const Photo({required this.id, required this.url});
  final String id;
  final String url;
}

class Listing {
  const Listing({
    required this.id,
    required this.title,
    required this.description,
    required this.status,
    required this.priceKobo,
    required this.condition,
    required this.categoryId,
    required this.categoryName,
    required this.categoryParentName,
    required this.state,
    required this.colour,
    required this.weightGrams,
    required this.parcelSize,
    required this.photos,
    required this.sellerName,
    required this.sellerShopName,
    required this.sellerInitials,
    required this.isOwner,
    required this.favourited,
    this.featured = false,
    this.boosted = false,
    required this.createdAt,
  });

  final String id;
  final String title;
  final String description;
  final String status;
  final int priceKobo;
  final String condition;
  final String categoryId;
  final String categoryName;
  final String? categoryParentName;
  final String state;
  final String? colour;
  final int weightGrams;
  final String parcelSize;
  final List<Photo> photos;
  final String sellerName;
  final String? sellerShopName;
  final String sellerInitials;
  final bool isOwner;
  final bool favourited;
  final bool featured;
  final bool boosted;
  final DateTime? createdAt;

  String? get coverUrl => photos.isEmpty ? null : photos.first.url;
  bool get isActive => status == 'ACTIVE';

  Listing copyWith({bool? favourited, String? status}) => Listing(
    id: id,
    title: title,
    description: description,
    status: status ?? this.status,
    priceKobo: priceKobo,
    condition: condition,
    categoryId: categoryId,
    categoryName: categoryName,
    categoryParentName: categoryParentName,
    state: state,
    colour: colour,
    weightGrams: weightGrams,
    parcelSize: parcelSize,
    photos: photos,
    sellerName: sellerName,
    sellerShopName: sellerShopName,
    sellerInitials: sellerInitials,
    isOwner: isOwner,
    favourited: favourited ?? this.favourited,
    featured: featured,
    boosted: boosted,
    createdAt: createdAt,
  );

  factory Listing.fromJson(Map<String, Object?> json) {
    final category = json['category'] as Map<String, Object?>? ?? const {};
    final condition = json['condition'] as Map<String, Object?>? ?? const {};
    final seller = json['seller'] as Map<String, Object?>? ?? const {};
    return Listing(
      id: _str(json['id']),
      title: _str(json['title']),
      description: _str(json['description']),
      status: _str(json['status']),
      priceKobo: _int(json['priceKobo']),
      condition: _str(condition['name']),
      categoryId: _str(category['id']),
      categoryName: _str(category['name']),
      categoryParentName: _strOrNull(category['parentName']),
      state: _str(json['state']),
      colour: _strOrNull(json['colour']),
      weightGrams: _int(json['weightGrams']),
      parcelSize: _str(json['parcelSize']),
      photos: _maps(
        json['images'],
      ).map((p) => Photo(id: _str(p['id']), url: _str(p['url']))).toList(),
      sellerName: _str(seller['name']),
      sellerShopName: _strOrNull(seller['shopName']),
      sellerInitials: _str(seller['initials']),
      isOwner: json['isOwner'] == true,
      favourited: json['favourited'] == true,
      featured: json['featured'] == true,
      boosted: json['boosted'] == true,
      createdAt: _date(json['createdAt']),
    );
  }
}

class ListingPage {
  const ListingPage({required this.items, required this.nextCursor});
  final List<Listing> items;
  final String? nextCursor;

  factory ListingPage.fromJson(Map<String, Object?> json) => ListingPage(
    items: _maps(json['items']).map(Listing.fromJson).toList(),
    nextCursor: _strOrNull(json['nextCursor']),
  );
}

class Address {
  const Address({
    required this.id,
    required this.label,
    required this.isDefault,
    required this.fullName,
    required this.phone,
    required this.street,
    required this.landmark,
    required this.lga,
    required this.city,
    required this.state,
  });

  final String id;
  final String label;
  final bool isDefault;
  final String fullName;
  final String phone;
  final String street;
  final String? landmark;
  final String lga;
  final String city;
  final String state;

  String get line =>
      [street, lga, city, state].where((p) => p.isNotEmpty).join(', ');

  factory Address.fromJson(Map<String, Object?> json) => Address(
    id: _str(json['id']),
    label: _str(json['label']),
    isDefault: json['isDefault'] == true,
    fullName: _str(json['fullName']),
    phone: _str(json['phone']),
    street: _str(json['street']),
    landmark: _strOrNull(json['landmark']),
    lga: _str(json['lga']),
    city: _str(json['city']),
    state: _str(json['state']),
  );
}

class ShippingOption {
  const ShippingOption({
    required this.quoteId,
    required this.courierName,
    required this.feeKobo,
    required this.etaText,
  });

  final String quoteId;
  final String courierName;
  final int feeKobo;
  final String? etaText;

  factory ShippingOption.fromJson(Map<String, Object?> json) => ShippingOption(
    quoteId: _str(json['quoteId']),
    courierName: _str(json['courierName']),
    feeKobo: _int(json['feeKobo']),
    etaText: _strOrNull(json['etaText']),
  );
}

class Offer {
  const Offer({
    required this.id,
    required this.listingId,
    required this.listingTitle,
    required this.listingPriceKobo,
    required this.amountKobo,
    required this.status,
    required this.buyerName,
    required this.hasOrder,
    required this.createdAt,
  });

  final String id;
  final String listingId;
  final String listingTitle;
  final int listingPriceKobo;
  final int amountKobo;
  final String status;
  final String buyerName;
  final bool hasOrder;
  final DateTime? createdAt;

  bool get isPending => status == 'PENDING';
  bool get isAccepted => status == 'ACCEPTED';

  factory Offer.fromJson(Map<String, Object?> json) => Offer(
    id: _str(json['id']),
    listingId: _str(json['listingId']),
    listingTitle: _str(json['listingTitle']),
    listingPriceKobo: _int(json['listingPriceKobo']),
    amountKobo: _int(json['amountKobo']),
    status: _str(json['status']),
    buyerName: _str((json['buyer'] as Map<String, Object?>?)?['name']),
    hasOrder: json['hasOrder'] == true,
    createdAt: _date(json['createdAt']),
  );
}

class OrderSummary {
  const OrderSummary({
    required this.id,
    required this.status,
    required this.isBuyer,
    required this.listingId,
    required this.listingTitle,
    required this.listingImageUrl,
    required this.counterpartyName,
    required this.buyerTotalKobo,
    required this.sellerEarningsKobo,
    required this.shipmentStatus,
    required this.createdAt,
  });

  final String id;
  final String status;
  final bool isBuyer;
  final String listingId;
  final String listingTitle;
  final String? listingImageUrl;
  final String counterpartyName;
  final int buyerTotalKobo;
  final int sellerEarningsKobo;
  final String? shipmentStatus;
  final DateTime? createdAt;

  /// What the signed-in user gets from the order: the buyer's total for a purchase, the seller's share for a sale.
  int get amountKobo => isBuyer ? buyerTotalKobo : sellerEarningsKobo;

  factory OrderSummary.fromJson(Map<String, Object?> json) {
    final listing = json['listing'] as Map<String, Object?>? ?? const {};
    final counterparty =
        json['counterparty'] as Map<String, Object?>? ?? const {};
    return OrderSummary(
      id: _str(json['id']),
      status: _str(json['status']),
      isBuyer: json['role'] == 'buyer',
      listingId: _str(listing['id']),
      listingTitle: _str(listing['title']),
      listingImageUrl: _strOrNull(listing['imageUrl']),
      counterpartyName: _str(counterparty['name']),
      buyerTotalKobo: _int(json['buyerTotalKobo']),
      sellerEarningsKobo: _int(json['sellerEarningsKobo']),
      shipmentStatus: _strOrNull(json['shipmentStatus']),
      createdAt: _date(json['createdAt']),
    );
  }
}

class OrderEvent {
  const OrderEvent({required this.toStatus, required this.at});
  final String toStatus;
  final DateTime? at;
}

class OrderDetail {
  const OrderDetail({
    required this.summary,
    required this.itemPriceKobo,
    required this.deliveryFeeKobo,
    required this.buyerProtectionFeeKobo,
    required this.sellerCommissionKobo,
    required this.deliveryAddress,
    required this.courierName,
    required this.trackingCode,
    required this.paymentStatus,
    required this.reviewRating,
    required this.paidAt,
    required this.completedAt,
    required this.autoConfirmAt,
    required this.events,
  });

  final OrderSummary summary;
  final int itemPriceKobo;
  final int deliveryFeeKobo;
  final int buyerProtectionFeeKobo;
  final int sellerCommissionKobo;
  final String? deliveryAddress;
  final String? courierName;
  final String? trackingCode;
  final String? paymentStatus;
  final int? reviewRating;
  final DateTime? paidAt;
  final DateTime? completedAt;
  final DateTime? autoConfirmAt;
  final List<OrderEvent> events;

  String get id => summary.id;
  String get status => summary.status;
  bool get isBuyer => summary.isBuyer;
  bool get isPaid => paymentStatus == 'SUCCESSFUL';

  factory OrderDetail.fromJson(Map<String, Object?> json) {
    final address = json['deliveryAddress'] as Map<String, Object?>?;
    final quote = json['shippingQuote'] as Map<String, Object?>?;
    final shipment = json['shipment'] as Map<String, Object?>?;
    final review = json['review'] as Map<String, Object?>?;
    return OrderDetail(
      summary: OrderSummary.fromJson(json),
      itemPriceKobo: _int(json['itemPriceKobo']),
      deliveryFeeKobo: _int(json['deliveryFeeKobo']),
      buyerProtectionFeeKobo: _int(json['buyerProtectionFeeKobo']),
      sellerCommissionKobo: _int(json['sellerCommissionKobo']),
      deliveryAddress: address == null
          ? null
          : '${_str(address['fullName'])}, ${_str(address['line'])}',
      courierName: _strOrNull(quote?['courierName']),
      trackingCode: _strOrNull(shipment?['trackingCode']),
      paymentStatus: _strOrNull(json['paymentStatus']),
      reviewRating: review == null ? null : _int(review['rating']),
      paidAt: _date(json['paidAt']),
      completedAt: _date(json['completedAt']),
      autoConfirmAt: _date(json['autoConfirmAt']),
      events: _maps(json['events'])
          .map(
            (e) =>
                OrderEvent(toStatus: _str(e['toStatus']), at: _date(e['at'])),
          )
          .toList(),
    );
  }
}

/// One boost plan, from `GET /boost-plans`. The price is kobo.
class BoostPlan {
  const BoostPlan({
    required this.id,
    required this.name,
    required this.days,
    required this.priceKobo,
    required this.description,
  });
  final String id;
  final String name;
  final int days;
  final int priceKobo;
  final String description;

  factory BoostPlan.fromJson(Map<String, Object?> json) => BoostPlan(
    id: _str(json['id']),
    name: _str(json['name']),
    days: _int(json['days']),
    priceKobo: _int(json['priceKobo']),
    description: _str(json['description']),
  );
}

/// A started boost payment. In mock mode the app completes it through the dev route instead of opening the link.
class BoostCheckout {
  const BoostCheckout({
    required this.boostId,
    required this.txRef,
    required this.paymentLink,
    required this.amountKobo,
    required this.isMock,
  });
  final String boostId;
  final String txRef;
  final String paymentLink;
  final int amountKobo;
  final bool isMock;

  factory BoostCheckout.fromJson(Map<String, Object?> json) => BoostCheckout(
    boostId: _str(json['boostId']),
    txRef: _str(json['txRef']),
    paymentLink: _str(json['paymentLink']),
    amountKobo: _int(json['amountKobo']),
    isMock: json['mode'] == 'mock',
  );
}

/// A boost's payment state, polled after checkout. Status is PENDING, SUCCESSFUL or FAILED.
class BoostStatus {
  const BoostStatus({
    required this.id,
    required this.listingId,
    required this.plan,
    required this.days,
    required this.status,
    required this.endsAt,
  });
  final String id;
  final String listingId;
  final String plan;
  final int days;
  final String status;
  final DateTime? endsAt;

  bool get isPaid => status == 'SUCCESSFUL';
  bool get isPending => status == 'PENDING';

  factory BoostStatus.fromJson(Map<String, Object?> json) => BoostStatus(
    id: _str(json['id']),
    listingId: _str(json['listingId']),
    plan: _str(json['plan']),
    days: _int(json['days']),
    status: _str(json['status']),
    endsAt: json['endsAt'] == null
        ? null
        : DateTime.parse(_str(json['endsAt'])),
  );
}

class Checkout {
  const Checkout({
    required this.txRef,
    required this.paymentLink,
    required this.amountKobo,
    required this.isMock,
  });
  final String txRef;
  final String paymentLink;
  final int amountKobo;
  final bool isMock;

  factory Checkout.fromJson(Map<String, Object?> json) => Checkout(
    txRef: _str(json['txRef']),
    paymentLink: _str(json['paymentLink']),
    amountKobo: _int(json['amountKobo']),
    isMock: json['mode'] == 'mock',
  );
}

class Tracking {
  const Tracking({
    required this.status,
    required this.trackingCode,
    required this.events,
  });
  final String status;
  final String? trackingCode;
  final List<({String message, String? location, DateTime? at})> events;

  factory Tracking.fromJson(Map<String, Object?> json) => Tracking(
    status: _str(json['status']),
    trackingCode: _strOrNull(json['trackingCode']),
    events: _maps(json['courierEvents'])
        .map(
          (e) => (
            message: _str(e['message']),
            location: _strOrNull(e['location']),
            at: _date(e['at']),
          ),
        )
        .toList(),
  );
}

class SentShipment {
  const SentShipment({
    required this.providerShipmentId,
    required this.status,
    required this.trackingUrl,
  });
  final String providerShipmentId;
  final String status;
  final String? trackingUrl;

  factory SentShipment.fromJson(Map<String, Object?> json) => SentShipment(
    providerShipmentId: _str(json['providerShipmentId']),
    status: _str(json['status']),
    trackingUrl: _strOrNull(json['trackingUrl']),
  );
}

class Conversation {
  const Conversation({
    required this.id,
    required this.listingId,
    required this.listingTitle,
    required this.listingImageUrl,
    required this.counterpartyName,
    required this.counterpartyInitials,
    required this.lastMessage,
    required this.lastMessageFromMe,
    required this.updatedAt,
  });

  final String id;
  final String listingId;
  final String listingTitle;
  final String? listingImageUrl;
  final String counterpartyName;
  final String counterpartyInitials;
  final String? lastMessage;
  final bool lastMessageFromMe;
  final DateTime? updatedAt;

  factory Conversation.fromJson(Map<String, Object?> json) {
    final counterparty =
        json['counterparty'] as Map<String, Object?>? ?? const {};
    final last = json['lastMessage'] as Map<String, Object?>?;
    return Conversation(
      id: _str(json['id']),
      listingId: _str(json['listingId']),
      listingTitle: _str(json['listingTitle']),
      listingImageUrl: _strOrNull(json['listingImageUrl']),
      counterpartyName: _str(counterparty['name']),
      counterpartyInitials: _str(counterparty['initials']),
      lastMessage: _strOrNull(last?['body']),
      lastMessageFromMe: last?['fromMe'] == true,
      updatedAt: _date(json['updatedAt']),
    );
  }
}

class ChatMessage {
  const ChatMessage({
    required this.id,
    required this.body,
    required this.fromMe,
    required this.createdAt,
  });
  final String id;
  final String body;
  final bool fromMe;
  final DateTime? createdAt;

  factory ChatMessage.fromJson(Map<String, Object?> json) => ChatMessage(
    id: _str(json['id']),
    body: _str(json['body']),
    fromMe: json['fromMe'] == true,
    createdAt: _date(json['createdAt']),
  );
}

class Bank {
  const Bank({required this.code, required this.name});
  final String code;
  final String name;

  factory Bank.fromJson(Map<String, Object?> json) =>
      Bank(code: _str(json['code']), name: _str(json['name']));
}

class BankAccount {
  const BankAccount({
    required this.id,
    required this.bankName,
    required this.accountLast4,
    required this.accountName,
  });

  final String id;
  final String bankName;
  final String accountLast4;
  final String accountName;

  factory BankAccount.fromJson(Map<String, Object?> json) => BankAccount(
    id: _str(json['id']),
    bankName: _str(json['bankName']),
    accountLast4: _str(json['accountLast4']),
    accountName: _str(json['accountName']),
  );
}

class Wallet {
  const Wallet({
    required this.availableKobo,
    required this.heldKobo,
    required this.pendingPayoutKobo,
    required this.minimumPayoutKobo,
    required this.transferFeeKobo,
  });

  final int availableKobo;
  final int heldKobo;
  final int pendingPayoutKobo;
  final int minimumPayoutKobo;
  final int transferFeeKobo;

  factory Wallet.fromJson(Map<String, Object?> json) => Wallet(
    availableKobo: _int(json['availableKobo']),
    heldKobo: _int(json['heldKobo']),
    pendingPayoutKobo: _int(json['pendingPayoutKobo']),
    minimumPayoutKobo: _int(json['minimumPayoutKobo']),
    transferFeeKobo: _int(json['transferFeeKobo']),
  );
}

class Payout {
  const Payout({
    required this.id,
    required this.amountKobo,
    required this.status,
    required this.bankName,
    required this.accountLast4,
    required this.failureReason,
    required this.createdAt,
  });

  final String id;
  final int amountKobo;
  final String status;
  final String bankName;
  final String accountLast4;
  final String? failureReason;
  final DateTime? createdAt;

  factory Payout.fromJson(Map<String, Object?> json) => Payout(
    id: _str(json['id']),
    amountKobo: _int(json['amountKobo']),
    status: _str(json['status']),
    bankName: _str(json['bankName']),
    accountLast4: _str(json['accountLast4']),
    failureReason: _strOrNull(json['failureReason']),
    createdAt: _date(json['createdAt']),
  );
}
