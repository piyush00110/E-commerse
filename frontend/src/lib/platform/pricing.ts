import type { AddonModule, Coupon, CustomConfig, Plan } from './types';

export interface PriceBreakdown {
  base: number;
  addons: { key: string; name: string; qty: number; unitPrice: number; total: number }[];
  subtotal: number;
  discount: number;
  total: number;
  currency: string;
}

export function calculatePrice(plan: Plan | null, config: CustomConfig, addons: AddonModule[], coupon?: Coupon | null): PriceBreakdown {
  const currency = plan?.currency || addons[0]?.currency || 'INR';
  const base = plan && !config.base_plan_id ? plan.price : plan ? plan.price : 0;
  const lines: PriceBreakdown['addons'] = [];
  for (const [key, qty] of Object.entries(config.addons || {})) {
    if (!qty || qty <= 0) continue;
    const a = addons.find((x) => x.key === key);
    if (!a) continue;
    const unit = a.price_per_unit;
    lines.push({ key, name: a.name, qty, unitPrice: unit, total: round2(unit * qty) });
  }
  const subtotal = round2(base + lines.reduce((s, l) => s + l.total, 0));
  let discount = 0;
  if (coupon) {
    discount = coupon.discount_type === 'percentage' ? round2((subtotal * coupon.discount_value) / 100) : round2(Math.min(coupon.discount_value, subtotal));
  }
  return { base, addons: lines, subtotal, discount, total: round2(Math.max(0, subtotal - discount)), currency };
}

export function validateCouponShape(coupon: Coupon, subtotal: number, planId?: string | null): string | null {
  if (!coupon.is_active) return 'Coupon is inactive';
  if (coupon.expires_at && new Date(coupon.expires_at) < new Date()) return 'Coupon has expired';
  if (coupon.max_redemptions != null && coupon.redeemed_count >= coupon.max_redemptions) return 'Coupon redemption limit reached';
  if (coupon.plan_ids && coupon.plan_ids.length && planId && !coupon.plan_ids.includes(planId)) return 'Coupon does not apply to this plan';
  if (subtotal <= 0) return 'Nothing to discount';
  return null;
}

export function periodEnd(fromCycle: string, customDays?: number | null, start = new Date()): string {
  const d = new Date(start);
  if (fromCycle === 'yearly') d.setFullYear(d.getFullYear() + 1);
  else if (fromCycle === 'monthly') d.setMonth(d.getMonth() + 1);
  else if (fromCycle === 'custom' && customDays) d.setDate(d.getDate() + customDays);
  else if (fromCycle === 'one_time') d.setFullYear(d.getFullYear() + 100); // effectively non-expiring trial of entitlement
  else d.setMonth(d.getMonth() + 1);
  return d.toISOString();
}

export function round2(n: number) { return Math.round(n * 100) / 100; }

/** -1 means unlimited. Returns 0..100+ percent used. */
export function usagePercent(used: number, limit: number): number {
  if (limit == null || limit < 0) return 0;
  if (limit === 0) return used > 0 ? 100 : 0;
  return Math.min(999, Math.round((used / limit) * 100));
}
export function isUnlimited(limit: number) { return limit == null || limit < 0; }
