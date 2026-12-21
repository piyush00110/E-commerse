import { NextResponse, type NextRequest } from 'next/server';
import { requireAuth, audit } from '@/lib/platform/supabase-server';
import { verifyPaymentSignature } from '@/lib/razorpayServer';
import { activateSubscription } from '@/lib/platform/billing-server';
import { jsonError, needAdmin, parseBody } from '../../_lib';

export const runtime = 'nodejs'; export const dynamic = 'force-dynamic';

/** POST { order_id (subscription_order), razorpay_order_id, razorpay_payment_id, razorpay_signature } */
export async function POST(req: NextRequest) {
  const gate = await requireAuth(req); if ('error' in gate && gate.error) return gate.error;
  const a = needAdmin(req, gate.caller); if ('error' in a) return a.error;
  const admin = a.admin; const caller = gate.caller!;
  const body = await parseBody(req) as Record<string, string>;
  const orderId = body.order_id || body.subscription_order_id;
  const rzpOrder = body.razorpay_order_id; const rzpPayment = body.razorpay_payment_id; const sig = body.razorpay_signature;
  if (!orderId || !rzpOrder || !rzpPayment || !sig) return jsonError('Missing Razorpay verification fields');
  let ok = false;
  try { ok = verifyPaymentSignature(rzpOrder, rzpPayment, sig); } catch { return jsonError('Razorpay not configured', 503); }
  if (!ok) return jsonError('Invalid payment signature', 400);

  const { data: order } = await admin.from('subscription_orders').select('*').eq('id', orderId).eq('user_id', caller.userId).maybeSingle();
  if (!order) return jsonError('Order not found', 404);
  if (order.status === 'paid') return NextResponse.json({ ok: true, already: true, order });
  if (order.provider_order_id && order.provider_order_id !== rzpOrder) return jsonError('Payment order mismatch', 400);

  const { data: plan } = order.plan_id
    ? await admin.from('plans').select('*').eq('id', order.plan_id).maybeSingle()
    : { data: null };
  const { data: rows } = order.coupon_code
    ? await admin.rpc('lookup_coupon', { p_code: order.coupon_code })
    : { data: null };
  const coupon = Array.isArray(rows) ? rows[0] : rows;
  const { subscriptionId } = await activateSubscription({
    admin, userId: caller.userId, orderId: order.id, plan: plan as never,
    customConfig: (order.custom_config_json || { addons: {} }) as never,
    provider: 'razorpay', paymentId: rzpPayment, coupon: coupon as never,
    discount: Number(order.discount_amount || 0), amount: Number(order.amount), currency: order.currency,
    email: caller.email,
  });
  await audit(admin, caller.userId, 'payment.verified', order.id, { provider: 'razorpay', payment_id: rzpPayment });
  return NextResponse.json({ ok: true, subscription_id: subscriptionId, redirect: '/dashboard' });
}
