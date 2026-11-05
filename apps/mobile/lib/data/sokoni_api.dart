import 'dart:typed_data';

import '../core/api_client.dart';
import '../core/config.dart';
import 'models.dart';

/// Every API call the app makes, one method per endpoint. Screens call these and never build paths themselves.
class SokoniApi {
  SokoniApi({
    required String? Function() tokenProvider,
    void Function()? onUnauthorized,
  }) : _client = ApiClient(
         baseUrl: apiBaseUrl,
         tokenProvider: tokenProvider,
         onUnauthorized: onUnauthorized,
       );

  final ApiClient _client;

  // Auth and profile

  Future<SignInResult> signInWithGoogle(String idToken) async =>
      SignInResult.fromJson(
        await _map(_client.post('/auth/google', body: {'idToken': idToken})),
      );

  Future<SignInResult> signUpWithEmail({
    required String email,
    required String password,
    required String fullName,
  }) async => SignInResult.fromJson(
    await _map(
      _client.post(
        '/auth/signup',
        body: {'email': email, 'password': password, 'fullName': fullName},
      ),
    ),
  );

  Future<SignInResult> signInWithEmail({
    required String email,
    required String password,
  }) async => SignInResult.fromJson(
    await _map(
      _client.post('/auth/login', body: {'email': email, 'password': password}),
    ),
  );

  Future<Me> me() async => Me.fromJson(await _map(_client.get('/me')));

  Future<Me> updateMe({String? fullName, String? phone}) async => Me.fromJson(
    await _map(
      _client.patch('/me', body: {'fullName': ?fullName, 'phone': ?phone}),
    ),
  );

  Future<List<Address>> addresses() async => (await _list(
    _client.get('/me/addresses'),
  )).map(Address.fromJson).toList();

  Future<Address> addAddress(Map<String, Object?> body) async =>
      Address.fromJson(await _map(_client.post('/me/addresses', body: body)));

  Future<Address> updateAddress(String id, Map<String, Object?> body) async =>
      Address.fromJson(
        await _map(_client.patch('/me/addresses/$id', body: body)),
      );

  Future<void> deleteAddress(String id) => _client.delete('/me/addresses/$id');

  Future<void> saveSellerProfile({
    required String shopName,
    required String pickupAddressId,
    String? bio,
  }) => _client.put(
    '/me/seller-profile',
    body: {
      'shopName': shopName,
      'pickupAddressId': pickupAddressId,
      'bio': ?bio,
    },
  );

  // Catalogue and listings

  Future<Catalogue> catalogue() async =>
      Catalogue.fromJson(await _map(_client.get('/catalogue')));

  Future<ListingPage> searchListings({
    String? query,
    String? categoryId,
    String? conditionId,
    String? state,
    String? section,
    int? minPriceKobo,
    int? maxPriceKobo,
    String? sort,
    String? cursor,
    int take = 20,
  }) async => ListingPage.fromJson(
    await _map(
      _client.get(
        '/listings',
        query: {
          if (query != null && query.isNotEmpty) 'q': query,
          'categoryId': ?categoryId,
          'conditionId': ?conditionId,
          'state': ?state,
          'section': ?section,
          'minPriceKobo': ?minPriceKobo?.toString(),
          'maxPriceKobo': ?maxPriceKobo?.toString(),
          'sort': ?sort,
          'cursor': ?cursor,
          'take': '$take',
        },
      ),
    ),
  );

  Future<Listing> listing(String id) async =>
      Listing.fromJson(await _map(_client.get('/listings/$id')));

  Future<Listing> createListing(Map<String, Object?> body) async =>
      Listing.fromJson(await _map(_client.post('/listings', body: body)));

  Future<Listing> updateListing(String id, Map<String, Object?> body) async =>
      Listing.fromJson(await _map(_client.patch('/listings/$id', body: body)));

  Future<Listing> publishListing(String id) async =>
      Listing.fromJson(await _map(_client.post('/listings/$id/publish')));

  Future<Listing> hideListing(String id) async =>
      Listing.fromJson(await _map(_client.post('/listings/$id/hide')));

  Future<void> deleteListing(String id) => _client.delete('/listings/$id');

  Future<Listing> uploadPhoto(
    String listingId, {
    required Uint8List bytes,
    required String filename,
  }) async => Listing.fromJson(
    await _map(
      _client.uploadFile(
        '/listings/$listingId/images',
        bytes: bytes,
        filename: filename,
      ),
    ),
  );

  Future<List<Listing>> myListings(List<String> statuses) async => (await _list(
    _client.get('/me/listings', query: {'status': statuses.join(',')}),
  )).map(Listing.fromJson).toList();

  Future<List<Listing>> favourites() async => (await _list(
    _client.get('/me/favourites'),
  )).map(Listing.fromJson).toList();

  Future<void> favourite(String listingId) =>
      _client.put('/listings/$listingId/favourite');

  Future<void> unfavourite(String listingId) =>
      _client.delete('/listings/$listingId/favourite');

  // Offers

  Future<Offer> makeOffer(String listingId, int amountKobo) async =>
      Offer.fromJson(
        await _map(
          _client.post(
            '/listings/$listingId/offers',
            body: {'amountKobo': amountKobo},
          ),
        ),
      );

  Future<List<Offer>> offersOn(String listingId) async => (await _list(
    _client.get('/listings/$listingId/offers'),
  )).map(Offer.fromJson).toList();

  Future<List<Offer>> myOffers() async =>
      (await _list(_client.get('/me/offers'))).map(Offer.fromJson).toList();

  Future<Offer> acceptOffer(String id) async =>
      Offer.fromJson(await _map(_client.post('/offers/$id/accept')));

  Future<Offer> declineOffer(String id) async =>
      Offer.fromJson(await _map(_client.post('/offers/$id/decline')));

  Future<Offer> withdrawOffer(String id) async =>
      Offer.fromJson(await _map(_client.post('/offers/$id/withdraw')));

  // Checkout, orders and shipping

  Future<List<ShippingOption>> shippingQuotes({
    required String listingId,
    required String addressId,
  }) async => (await _list(
    _client.post(
      '/shipping/quotes',
      body: {'listingId': listingId, 'deliveryAddressId': addressId},
    ),
  )).map(ShippingOption.fromJson).toList();

  Future<OrderDetail> createOrder({
    required String listingId,
    String? offerId,
  }) async => OrderDetail.fromJson(
    await _map(
      _client.post(
        '/orders',
        body: {'listingId': listingId, 'offerId': ?offerId},
      ),
    ),
  );

  Future<OrderDetail> setDelivery(String orderId, String quoteId) async =>
      OrderDetail.fromJson(
        await _map(
          _client.patch(
            '/orders/$orderId/delivery',
            body: {'shippingQuoteId': quoteId},
          ),
        ),
      );

  Future<OrderDetail> order(String id) async =>
      OrderDetail.fromJson(await _map(_client.get('/orders/$id')));

  Future<List<OrderSummary>> orders({required bool asBuyer}) async =>
      (await _list(
        _client.get('/orders', query: {'role': asBuyer ? 'buyer' : 'seller'}),
      )).map(OrderSummary.fromJson).toList();

  Future<OrderDetail> cancelOrder(String id) async =>
      OrderDetail.fromJson(await _map(_client.post('/orders/$id/cancel')));

  Future<OrderDetail> confirmDelivery(String id) async => OrderDetail.fromJson(
    await _map(_client.post('/orders/$id/confirm-delivery')),
  );

  Future<OrderDetail> reviewOrder(
    String id, {
    required int rating,
    String? comment,
  }) async => OrderDetail.fromJson(
    await _map(
      _client.post(
        '/orders/$id/review',
        body: {'rating': rating, 'comment': ?comment},
      ),
    ),
  );

  Future<Checkout> startPayment(String orderId) async =>
      Checkout.fromJson(await _map(_client.post('/orders/$orderId/payment')));

  /// Dev only. Completes a mock charge, as Flutterwave's webhook would after a real payment.
  Future<void> completeMockPayment(String txRef) =>
      _client.post('/dev/payments/$txRef/complete');

  Future<SentShipment> sendOrder(String orderId) async => SentShipment.fromJson(
    await _map(_client.post('/shipping/orders/$orderId/send')),
  );

  Future<Tracking> tracking(String orderId) async => Tracking.fromJson(
    await _map(_client.get('/shipping/orders/$orderId/tracking')),
  );

  // Messages

  Future<Conversation> openConversation(String listingId) async =>
      Conversation.fromJson(
        await _map(_client.post('/listings/$listingId/conversation')),
      );

  Future<List<Conversation>> conversations() async => (await _list(
    _client.get('/me/conversations'),
  )).map(Conversation.fromJson).toList();

  Future<List<ChatMessage>> messages(String conversationId) async =>
      (await _list(
        _client.get('/conversations/$conversationId/messages'),
      )).map(ChatMessage.fromJson).toList();

  Future<ChatMessage> sendMessage(String conversationId, String body) async =>
      ChatMessage.fromJson(
        await _map(
          _client.post(
            '/conversations/$conversationId/messages',
            body: {'body': body},
          ),
        ),
      );

  // Money out

  Future<Wallet> wallet() async =>
      Wallet.fromJson(await _map(_client.get('/me/wallet')));

  Future<List<Bank>> banks() async =>
      (await _list(_client.get('/banks'))).map(Bank.fromJson).toList();

  Future<List<BankAccount>> bankAccounts() async => (await _list(
    _client.get('/me/bank-accounts'),
  )).map(BankAccount.fromJson).toList();

  Future<BankAccount> addBankAccount({
    required String bankCode,
    required String accountNumber,
  }) async => BankAccount.fromJson(
    await _map(
      _client.post(
        '/me/bank-accounts',
        body: {'bankCode': bankCode, 'accountNumber': accountNumber},
      ),
    ),
  );

  Future<void> removeBankAccount(String id) =>
      _client.delete('/me/bank-accounts/$id');

  Future<Payout> requestPayout({
    required String bankAccountId,
    required int amountKobo,
  }) async => Payout.fromJson(
    await _map(
      _client.post(
        '/me/payouts',
        body: {'bankAccountId': bankAccountId, 'amountKobo': amountKobo},
      ),
    ),
  );

  Future<List<Payout>> payouts() async =>
      (await _list(_client.get('/me/payouts'))).map(Payout.fromJson).toList();

  // Boosts

  Future<List<BoostPlan>> boostPlans() async => (await _list(
    _client.get('/boost-plans'),
  )).map(BoostPlan.fromJson).toList();

  Future<BoostCheckout> startBoost(String listingId, String planId) async =>
      BoostCheckout.fromJson(
        await _map(
          _client.post('/listings/$listingId/boosts', body: {'plan': planId}),
        ),
      );

  Future<BoostStatus> boostStatus(String boostId) async =>
      BoostStatus.fromJson(await _map(_client.get('/boosts/$boostId')));

  static Future<Map<String, Object?>> _map(Future<Object?> call) async =>
      (await call) as Map<String, Object?>? ?? const {};

  static Future<List<Map<String, Object?>>> _list(Future<Object?> call) async =>
      ((await call) as List? ?? const []).cast<Map<String, Object?>>();
}
