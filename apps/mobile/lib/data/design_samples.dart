/// Hardcoded data for design elements the API does not provide yet.
///
/// Everything in this file is placeholder content taken from the Sokoni design canvas. Replace each value with
/// the matching API response when that endpoint exists. Nothing here is saved to the server.
library;

/// Payment methods shown at checkout. Flutterwave's hosted page offers the same methods.
const checkoutPaymentMethods = <({String title, String subtitle})>[
  (title: 'Card', subtitle: 'Mastercard •••• 8451'),
  (title: 'Bank transfer', subtitle: 'Pay to a temporary account'),
  (title: 'USSD', subtitle: 'Pay from any Nigerian bank'),
];

/// The seller's counter-offer shown in a conversation.
const sampleCounterOfferNaira = 1780000;
const sampleCounterOfferExpiry = 'Expires in 1 h';

/// Suggested price band shown on the sell price step.
const sampleSuggestedPriceRange = '₦1,800,000 to ₦1,900,000';

/// Default for the "auto-decline below" option on the sell price step.
const sampleAutoDeclineNaira = 1500000;

/// Price drop shown on the first saved item.
const sampleFavouritePriceDrop = 'Price dropped ₦150k';

/// Notifications for the signed-in user. The API has no notification feed yet.
const sampleNotifications = <({bool today, String text, String time, String kind})>[
  (
    today: true,
    text: 'Chidi Okeke countered your offer with ₦1,780,000.',
    time: '2 minutes ago',
    kind: 'offer',
  ),
  (
    today: true,
    text: 'Your MacBook Air is in transit. Tracking code SKB-2948-1182.',
    time: '1 hour ago',
    kind: 'shipping',
  ),
  (
    today: false,
    text:
        'Delivery failed for your standing desk order. Retry or contact support.',
    time: 'Yesterday',
    kind: 'warning',
  ),
  (
    today: false,
    text: 'Ibrahim Musa confirmed delivery. Payment of ₦65,000 was released.',
    time: '12 October',
    kind: 'success',
  ),
  (
    today: false,
    text: 'Your Standing desk listing got 12 views this week.',
    time: '10 October',
    kind: 'reminder',
  ),
];

/// Boost plans. Boosting has no API or payment flow yet.
const boostPlans = <({String name, String detail, int priceNaira, int days})>[
  (
    name: 'Standard',
    detail: '3 days · Shown in search near you',
    priceNaira: 2000,
    days: 3,
  ),
  (
    name: 'Plus',
    detail: '7 days · Shown first in its category, with a Boosted badge',
    priceNaira: 5000,
    days: 7,
  ),
  (
    name: 'Premium',
    detail: '14 days · Featured on Home, with a Boosted badge',
    priceNaira: 12000,
    days: 14,
  ),
];

/// Edit profile fields without an API yet.
const sampleUsername = '@tunde.adeyemi';
const sampleBio =
    'Verified buyer. I like tidy, well-kept items and quick, friendly replies.';

/// Filter options without an API yet.
const sampleLocationOptions = ['Near me', 'Within 10 km', 'Lagos', 'Abuja'];
