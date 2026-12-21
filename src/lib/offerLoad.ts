export type PlanId = 'yearly' | 'monthly' | 'weekly' | 'lifetime';

export type IntroLike = {
  price: number;
  periodNumberOfUnits: number;
  periodUnit: string;
} | null;

export type StoreProductLike = {
  identifier: string;
  priceString: string;
  price: number;
  introPrice: IntroLike;
};

export type LoadedPlan = {
  pkg?: { product: StoreProductLike };
  product?: StoreProductLike;
};

export type Offer = Record<PlanId, LoadedPlan>;

export type OfferLoadResult =
  | { status: 'ready'; offer: Offer }
  | { status: 'unavailable'; offer: Offer; message: string };

export type PaywallPhase = 'loading' | 'unavailable' | 'ready';

export const PLAN_IDS: PlanId[] = ['yearly', 'monthly', 'weekly', 'lifetime'];

export const emptyOffer = (): Offer => ({ yearly: {}, monthly: {}, weekly: {}, lifetime: {} });

export function productOf(plan: LoadedPlan | undefined): StoreProductLike | undefined {
  return plan?.pkg?.product ?? plan?.product;
}

export function availablePlanIds(offer: Offer): PlanId[] {
  return PLAN_IDS.filter((id) => Boolean(productOf(offer[id])?.priceString));
}

export function offerIsReady(offer: Offer): boolean {
  return availablePlanIds(offer).length > 0;
}

export function paywallPhase(loading: boolean, offer: Offer | null): PaywallPhase {
  if (loading) return 'loading';
  if (!offer || !offerIsReady(offer)) return 'unavailable';
  return 'ready';
}

export function preferredPlan(offer: Offer, current: PlanId): PlanId {
  const available = availablePlanIds(offer);
  if (available.includes(current)) return current;
  return available[0] ?? current;
}
