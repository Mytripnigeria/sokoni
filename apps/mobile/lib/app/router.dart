import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../core/session.dart';
import '../features/account/account_screen.dart';
import '../features/account/complete_profile_screen.dart';
import '../features/account/edit_profile_screen.dart';
import '../features/account/help_support_screen.dart';
import '../features/account/notifications_screen.dart';
import '../data/models.dart';
import '../features/addresses/add_address_screen.dart';
import '../features/addresses/addresses_screen.dart';
import '../features/auth/email_auth_screen.dart';
import '../features/auth/sign_in_screen.dart';
import '../features/auth/splash_screen.dart';
import '../features/adverts/my_adverts_screen.dart';
import '../features/boost/boost_payment_screen.dart';
import '../features/boost/boost_plan_screen.dart';
import '../features/boost/boost_success_screen.dart';
import '../features/checkout/checkout_screen.dart';
import '../features/checkout/payment_waiting_screen.dart';
import '../features/favourites/favourites_screen.dart';
import '../features/home/home_screen.dart';
import '../features/listing/listing_details_screen.dart';
import '../features/listing/price_locked_screen.dart';
import '../features/listing/listing_screen.dart';
import '../features/messages/chat_screen.dart';
import '../features/messages/messages_screen.dart';
import '../features/orders/deal_screen.dart';
import '../features/orders/orders_screen.dart';
import '../features/orders/review_screen.dart';
import '../features/orders/ship_order_screen.dart';
import '../features/orders/tracking_screen.dart';
import '../features/payouts/add_bank_account_screen.dart';
import '../features/payouts/payout_accounts_screen.dart';
import '../features/payouts/withdraw_confirm_screen.dart';
import '../features/payouts/withdraw_screen.dart';
import '../features/payouts/withdraw_history_screen.dart';
import '../features/payouts/withdraw_success_screen.dart';
import '../features/search/search_screen.dart';
import '../features/sell/listed_screen.dart';
import '../features/sell/sell_delivery_screen.dart';
import '../features/sell/sell_details_screen.dart';
import '../features/sell/sell_photos_screen.dart';
import '../features/sell/sell_price_screen.dart';
import '../features/sell/sell_review_screen.dart';
import '../shared/app_shell.dart';

final _rootNavigatorKey = GlobalKey<NavigatorState>(debugLabel: 'root');

/// Routes that work without signing in. Everything else sends a guest to the sign-in screen first.
bool _isPublic(String location) {
  return location == '/' ||
      location == '/auth' ||
      location == '/auth/email' ||
      location == '/home' ||
      location == '/search' ||
      location == '/home/search' ||
      location.startsWith('/listing/');
}

/// Builds the app's router. The session drives the redirects and rebuilds them when sign-in changes.
GoRouter buildRouter(SessionController session) {
  return GoRouter(
    navigatorKey: _rootNavigatorKey,
    initialLocation: '/',
    refreshListenable: session,
    redirect: (context, state) {
      final location = state.matchedLocation;
      final next = Uri.encodeComponent(state.uri.toString());
      if (!session.isSignedIn && !_isPublic(location)) {
        return '/auth?next=$next';
      }
      if (session.isSignedIn && location == '/auth') {
        return state.uri.queryParameters['next'] ?? '/home';
      }
      final needsPhone =
          location.startsWith('/checkout/') || location.startsWith('/sell/');
      if (session.isSignedIn && needsPhone && !session.me!.hasPhone) {
        return '/complete-profile?next=$next';
      }
      return null;
    },
    routes: [
      GoRoute(path: '/', builder: (context, state) => const SplashScreen()),
      GoRoute(path: '/auth', builder: (context, state) => const SignInScreen()),
      GoRoute(
        path: '/auth/email',
        builder: (context, state) => EmailAuthScreen(
          createAccount: state.uri.queryParameters['mode'] == 'signup',
          next: state.uri.queryParameters['next'] ?? '',
        ),
      ),
      GoRoute(
        path: '/complete-profile',
        builder: (context, state) =>
            CompleteProfileScreen(next: state.uri.queryParameters['next']),
      ),
      StatefulShellRoute.indexedStack(
        builder: (context, state, navigationShell) =>
            AppShell(navigationShell: navigationShell),
        branches: [
          StatefulShellBranch(
            routes: [
              GoRoute(
                path: '/home',
                builder: (context, state) => const HomeScreen(),
                routes: [
                  GoRoute(
                    path: 'search',
                    builder: (context, state) => SearchScreen(
                      categoryId: state.uri.queryParameters['category'],
                    ),
                  ),
                ],
              ),
            ],
          ),
          StatefulShellBranch(
            routes: [
              GoRoute(
                path: '/adverts',
                builder: (context, state) => const MyAdvertsScreen(),
              ),
            ],
          ),
          StatefulShellBranch(
            routes: [
              GoRoute(
                path: '/messages',
                builder: (context, state) => const MessagesScreen(),
              ),
            ],
          ),
          StatefulShellBranch(
            routes: [
              GoRoute(
                path: '/account',
                builder: (context, state) => const AccountScreen(),
                routes: [
                  GoRoute(
                    path: 'orders',
                    builder: (context, state) => const OrdersScreen(),
                  ),
                  GoRoute(
                    path: 'notifications',
                    builder: (context, state) => const NotificationsScreen(),
                  ),
                ],
              ),
            ],
          ),
        ],
      ),
      GoRoute(
        parentNavigatorKey: _rootNavigatorKey,
        path: '/listing/:id',
        builder: (context, state) =>
            ListingScreen(listingId: state.pathParameters['id']!),
        routes: [
          GoRoute(
            parentNavigatorKey: _rootNavigatorKey,
            path: 'details',
            builder: (context, state) =>
                ListingDetailsScreen(listingId: state.pathParameters['id']!),
          ),
        ],
      ),
      GoRoute(
        parentNavigatorKey: _rootNavigatorKey,
        path: '/conversation/:id',
        builder: (context, state) =>
            ChatScreen(conversationId: state.pathParameters['id']!),
      ),
      GoRoute(
        parentNavigatorKey: _rootNavigatorKey,
        path: '/price-locked/:id',
        builder: (context, state) =>
            PriceLockedScreen(listingId: state.pathParameters['id']!),
      ),
      GoRoute(
        parentNavigatorKey: _rootNavigatorKey,
        path: '/checkout/:id',
        builder: (context, state) => CheckoutScreen(
          listingId: state.pathParameters['id']!,
          offerId: state.uri.queryParameters['offer'],
        ),
      ),
      GoRoute(
        parentNavigatorKey: _rootNavigatorKey,
        path: '/orders/:id/pay',
        builder: (context, state) => PaymentWaitingScreen(
          orderId: state.pathParameters['id']!,
          txRef: state.uri.queryParameters['tx'],
          mock: state.uri.queryParameters['mock'] == 'true',
        ),
      ),
      GoRoute(
        parentNavigatorKey: _rootNavigatorKey,
        path: '/deal/:id',
        builder: (context, state) =>
            DealScreen(orderId: state.pathParameters['id']!),
      ),
      GoRoute(
        parentNavigatorKey: _rootNavigatorKey,
        path: '/orders/:id/tracking',
        builder: (context, state) =>
            TrackingScreen(orderId: state.pathParameters['id']!),
      ),
      GoRoute(
        parentNavigatorKey: _rootNavigatorKey,
        path: '/orders/:id/ship',
        builder: (context, state) =>
            ShipOrderScreen(orderId: state.pathParameters['id']!),
      ),
      GoRoute(
        parentNavigatorKey: _rootNavigatorKey,
        path: '/orders/:id/review',
        builder: (context, state) =>
            ReviewScreen(orderId: state.pathParameters['id']!),
      ),
      GoRoute(
        parentNavigatorKey: _rootNavigatorKey,
        path: '/sell/photos',
        builder: (context, state) => const SellPhotosScreen(),
      ),
      GoRoute(
        parentNavigatorKey: _rootNavigatorKey,
        path: '/sell/details',
        builder: (context, state) => const SellDetailsScreen(),
      ),
      GoRoute(
        parentNavigatorKey: _rootNavigatorKey,
        path: '/sell/price',
        builder: (context, state) => const SellPriceScreen(),
      ),
      GoRoute(
        parentNavigatorKey: _rootNavigatorKey,
        path: '/sell/delivery',
        builder: (context, state) => const SellDeliveryScreen(),
      ),
      GoRoute(
        parentNavigatorKey: _rootNavigatorKey,
        path: '/sell/review',
        builder: (context, state) => const SellReviewScreen(),
      ),
      GoRoute(
        parentNavigatorKey: _rootNavigatorKey,
        path: '/sell/listed',
        builder: (context, state) =>
            ListedScreen(listingId: state.uri.queryParameters['id']),
      ),
      GoRoute(
        parentNavigatorKey: _rootNavigatorKey,
        path: '/addresses',
        builder: (context, state) => const AddressesScreen(),
      ),
      GoRoute(
        parentNavigatorKey: _rootNavigatorKey,
        path: '/addresses/new',
        builder: (context, state) => const AddAddressScreen(),
      ),
      GoRoute(
        parentNavigatorKey: _rootNavigatorKey,
        path: '/addresses/:id/edit',
        builder: (context, state) =>
            AddAddressScreen(existing: state.extra as Address?),
      ),
      GoRoute(
        parentNavigatorKey: _rootNavigatorKey,
        path: '/favourites',
        builder: (context, state) => const FavouritesScreen(),
      ),
      GoRoute(
        parentNavigatorKey: _rootNavigatorKey,
        path: '/profile/edit',
        builder: (context, state) => const EditProfileScreen(),
      ),
      GoRoute(
        parentNavigatorKey: _rootNavigatorKey,
        path: '/help',
        builder: (context, state) => const HelpSupportScreen(),
      ),
      GoRoute(
        parentNavigatorKey: _rootNavigatorKey,
        path: '/payouts',
        builder: (context, state) => const PayoutAccountsScreen(),
      ),
      GoRoute(
        parentNavigatorKey: _rootNavigatorKey,
        path: '/payouts/add',
        builder: (context, state) => const AddBankAccountScreen(),
      ),
      GoRoute(
        parentNavigatorKey: _rootNavigatorKey,
        path: '/withdraw',
        builder: (context, state) => const WithdrawScreen(),
      ),
      GoRoute(
        parentNavigatorKey: _rootNavigatorKey,
        path: '/withdraw/confirm',
        builder: (context, state) => WithdrawConfirmScreen(
          bankAccountId: state.uri.queryParameters['account'] ?? '',
          amountKobo: _intParam(state.uri.queryParameters['amount']),
        ),
      ),
      GoRoute(
        parentNavigatorKey: _rootNavigatorKey,
        path: '/withdraw/success',
        builder: (context, state) => WithdrawSuccessScreen(
          amountKobo: _intParam(state.uri.queryParameters['amount']),
          reference: state.uri.queryParameters['ref'],
        ),
      ),
      GoRoute(
        parentNavigatorKey: _rootNavigatorKey,
        path: '/withdraw/history',
        builder: (context, state) => const WithdrawHistoryScreen(),
      ),
      GoRoute(
        parentNavigatorKey: _rootNavigatorKey,
        path: '/boost/:id',
        builder: (context, state) =>
            BoostPlanScreen(listingId: state.pathParameters['id']!),
      ),
      GoRoute(
        parentNavigatorKey: _rootNavigatorKey,
        path: '/boost/:id/pay',
        builder: (context, state) => BoostPaymentScreen(
          listingId: state.pathParameters['id']!,
          planId: state.uri.queryParameters['plan'] ?? 'PLUS',
        ),
      ),
      GoRoute(
        parentNavigatorKey: _rootNavigatorKey,
        path: '/boost/:id/success',
        builder: (context, state) => BoostSuccessScreen(
          listingId: state.pathParameters['id']!,
          boostId: state.uri.queryParameters['boost'] ?? '',
        ),
      ),
    ],
  );
}

/// Reads an integer query parameter, falling back when it is missing or not a number.
int _intParam(String? value, {int fallback = 0}) {
  return int.tryParse(value ?? '') ?? fallback;
}
