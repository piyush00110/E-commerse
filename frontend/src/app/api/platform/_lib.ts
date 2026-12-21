import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import type { SupabaseClient } from '@supabase/supabase-js';
import { hasServiceRole, requestDataClient, type Caller } from '@/lib/platform/supabase-server';
import { calculatePrice, validateCouponShape } from '@/lib/platform/pricing';
import type { Coupon, CustomConfig, Plan } from '@/lib/platform/types';

export function jsonError(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

/** Request-scoped data client. Uses the service-role key when configured;
 *  otherwise an anon client carrying the caller's session (RLS enforces
 *  owner/admin rules, incl. super-admin policies from the platform migration). */
export function needAdmin(req?: NextRequest, caller?: Caller | null): { admin: SupabaseClient } | { error: NextResponse } {
  const admin = requestDataClient(caller);
  if (!admin) return { error: jsonError('Supabase is not configured: set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY, and run the platform migration.', 503) };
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
    // Security-definer RPC so coupon lookup works for any caller without
    // exposing the coupons table (no service-role key required).
    const { data: rows } = await admin.rpc('lookup_coupon', { p_code: couponCode.toUpperCase() });
    const data = Array.isArray(rows) ? rows[0] : rows;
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
