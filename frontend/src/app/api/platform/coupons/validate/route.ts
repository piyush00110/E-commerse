import { NextResponse, type NextRequest } from 'next/server';
import { publicServerClient } from '@/lib/platform/supabase-server';
import { validateCouponShape, calculatePrice } from '@/lib/platform/pricing';
import type { Coupon } from '@/lib/platform/types';
import { jsonError, parseBody } from '../../_lib';

export const runtime = 'nodejs'; export const dynamic = 'force-dynamic';

/** POST { code, plan_id?, subtotal? } — public-safe: returns discount maths only, never internal fields beyond those needed. */
export async function POST(req: NextRequest) {
  const admin = publicServerClient();
  if (!admin) return jsonError('Coupons unavailable until Supabase is configured.', 503);
  const body = await parseBody(req) as { code?: string; plan_id?: string | null; subtotal?: number };
  const code = String(body.code || '').trim().toUpperCase();
  if (!code) return jsonError('Coupon code required');
  const { data: rows, error } = await admin.rpc('lookup_coupon', { p_code: code });
  const data = Array.isArray(rows) ? rows[0] : rows;
  if (error || !data) return jsonError('Coupon not found', 404);
  const coupon = data as Coupon;
  const subtotal = Number(body.subtotal || 0);
  // If no subtotal given, validate against the plan price when plan_id present.
  let effective = subtotal;
  if (!effective && body.plan_id) {
    const { data: plan } = await admin.from('plans').select('price').eq('id', body.plan_id).maybeSingle();
    effective = Number(plan?.price || 0);
  }
  const errMsg = validateCouponShape(coupon, effective || 1, body.plan_id);
  if (errMsg) return jsonError(errMsg);
  const discount = coupon.discount_type === 'percentage' ? (effective * coupon.discount_value) / 100 : Math.min(coupon.discount_value, effective);
  return NextResponse.json({ coupon, discount: Math.round(discount * 100) / 100, subtotal: effective });
}
export { calculatePrice };
