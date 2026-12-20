import { NextResponse } from 'next/server';
import type { SupabaseClient } from '@supabase/supabase-js';
import { adminClient, hasServiceRole } from '@/lib/platform/supabase-server';
import { calculatePrice, validateCouponShape } from '@/lib/platform/pricing';
import type { Coupon, CustomConfig, Plan } from '@/lib/platform/types';

export function jsonError(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}
export function needAdmin(): { admin: SupabaseClient } | { error: NextResponse } {
  const admin = adminClient();
  if (!admin) return { error: jsonError('Server not configured: set SUPABASE_SERVICE_ROLE_KEY (and run the platform migration).', 503) };
  return { admin };
}
export { hasServiceRole };

export async function loadPricing(admin: SupabaseClient, planId: string | null, config: CustomConfig, couponCode?: string | null) {
  let plan: Plan | null = null;
  if (planId) {
    const { data } = await admin.from('plans').select('*').eq('id', planId).maybeSingle();
    plan = data as Plan | null;
    if (!data) throw new Error('Plan not found');
  }
  const { data: addons } = await admin.from('addon_modules').select('*').eq('is_active', true);
  let coupon: Coupon | null = null;
  if (couponCode) {
    const { data } = await admin.from('coupons').select('*').eq('code', couponCode.toUpperCase()).maybeSingle();
    if (!data) throw new Error('Coupon not found');
    coupon = data as Coupon;
    const preliminary = calculatePrice(plan, config, addons || []);
    const err = validateCouponShape(coupon, preliminary.subtotal, planId);
    if (err) throw new Error(err);
  }
  const breakdown = calculatePrice(plan, config, addons || [], coupon);
  return { plan, addons: addons || [], coupon, breakdown };
}

export function parseBody(req: Request) { return req.json().catch(() => ({})); }
