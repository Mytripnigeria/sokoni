/** Boost plans as shown in the app. Prices are kobo. Boosting is a platform fee, paid through the same gateway as orders. */
export type BoostPlanId = 'STANDARD' | 'PLUS' | 'PREMIUM';

export interface BoostPlan {
  id: BoostPlanId;
  name: string;
  days: number;
  priceKobo: number;
  description: string;
}

export const BOOST_PLANS: readonly BoostPlan[] = [
  { id: 'STANDARD', name: 'Standard', days: 3, priceKobo: 200_000, description: 'Shown in search near you' },
  {
    id: 'PLUS',
    name: 'Plus',
    days: 7,
    priceKobo: 500_000,
    description: 'Shown first in its category, with a Boosted badge',
  },
  {
    id: 'PREMIUM',
    name: 'Premium',
    days: 14,
    priceKobo: 1_200_000,
    description: 'Featured on Home, with a Boosted badge',
  },
];

export const BOOST_PLAN_IDS = BOOST_PLANS.map((plan) => plan.id);

export function findBoostPlan(id: string): BoostPlan | undefined {
  return BOOST_PLANS.find((plan) => plan.id === id);
}

/** Prefix on every boost payment reference. Webhooks and dev completion use it to tell a boost from an order. */
export const BOOST_TX_PREFIX = 'SKN-BST-';

export function isBoostReference(txRef: string): boolean {
  return txRef.startsWith(BOOST_TX_PREFIX);
}
