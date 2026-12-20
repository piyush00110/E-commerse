import { NextResponse } from 'next/server';
import { adminClient, audit } from '@/lib/platform/supabase-server';
import { verifyStripeSignature, activateSubscription, getStripe } from '@/lib/platform/billing-server';

export const runtime = 'nodejs'; export const dynamic = 'force-dynamic';

/**
 * POST /api/platform/webhooks/stripe
 * Configure in Stripe Dashboard → Developers → Webhooks:
 *  URL: https://yourdomain.com/api/platform/webhooks/stripe
 *  Events: checkout.session.completed, payment_intent.succeeded, charge.refunded
 * Signature verified with STRIPE_WEBHOOK_SECRET (timestamp tolerance enforced).
 */
export async function POST(req: Request) {
  const raw = await req.text();
  const secret = process.env.STRIPE_WEBHOOK_SECRET || '';
  const sig = req.headers.get('stripe-signature') || '';
  if (!secret) return NextResponse.json({ error: 'Stripe webhook secret not configured' }, { status: 503 });
  if (!sig || !verifyStripeSignature(raw, sig, secret)) return NextResponse.json({ error: 'Invalid signature' }, { status: 400 });

  let event: { type?: string; data?: { object?: Record<string, unknown> } };
  try { event = JSON.parse(raw); } catch { return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 }); }

  const obj = (event.data?.object || {}) as Record<string, any>;
  const subOrderId: string | undefined = obj.metadata?.subscription_order_id || obj.client_reference_id;
  const admin = adminClient();
  if (!admin || !subOrderId) return NextResponse.json({ received: true });

  if (event.type === 'checkout.session.completed' && obj.payment_status === 'paid') {
    const { data: order } = await admin.from('subscription_orders').select('*').eq('id', subOrderId).maybeSingle();
    if (order && order.status !== 'paid') {
      const { data: plan } = order.plan_id ? await admin.from('plans').select('*').eq('id', order.plan_id).maybeSingle() : { data: null };
      const { data: coupon } = order.coupon_id ? await admin.from('coupons').select('*').eq('id', order.coupon_id).maybeSingle() : { data: null };
      await activateSubscription({
        admin, userId: order.user_id, orderId: order.id, plan: plan as never,
        customConfig: (order.custom_config_json || { addons: {} }) as never,
        provider: 'stripe', paymentId: typeof obj.payment_intent === 'string' ? obj.payment_intent : null,
        providerSubId: typeof obj.subscription === 'string' ? obj.subscription : null,
        coupon: coupon as never, discount: Number(order.discount_amount || 0),
        amount: Number(order.amount), currency: order.currency,
      });
      await audit(admin, order.user_id, 'webhook.stripe.paid', order.id, { session: obj.id });
    }
  }
  if (event.type === 'charge.refunded') {
    await admin.from('subscription_orders').update({ status: 'refunded' }).eq('id', subOrderId);
    await audit(admin, null, 'webhook.stripe.refunded', subOrderId, { charge: obj.id });
  }
  const stripe = await getStripe(); void stripe;
  return NextResponse.json({ received: true });
}
