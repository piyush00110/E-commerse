import { NextResponse } from 'next/server';
import { adminClient, audit } from '@/lib/platform/supabase-server';
import { verifyRazorpayWebhook, activateSubscription } from '@/lib/platform/billing-server';

export const runtime = 'nodejs'; export const dynamic = 'force-dynamic';

/**
 * POST /api/platform/webhooks/razorpay
 * Configure in Razorpay Dashboard → Webhooks with events payment.captured / order.paid
 * and RAZORPAY_WEBHOOK_SECRET. HMAC-SHA256 signature verified over the raw body.
 * Handles SaaS subscription orders only (notes.kind = saas_subscription);
 * storefront product orders are handled by /api/payments/razorpay/webhook.
 */
export async function POST(req: Request) {
  const raw = await req.text();
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET || '';
  const sig = req.headers.get('x-razorpay-signature') || req.headers.get('X-Razorpay-Signature') || '';
  if (!secret) return NextResponse.json({ error: 'Webhook secret not configured' }, { status: 503 });
  if (!sig || !verifyRazorpayWebhook(raw, sig, secret)) return NextResponse.json({ error: 'Invalid signature' }, { status: 400 });

  let event: { event?: string; payload?: Record<string, { entity?: Record<string, unknown> }> };
  try { event = JSON.parse(raw); } catch { return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 }); }

  const payment = event.payload?.payment?.entity as { id?: string; order_id?: string; status?: string; notes?: Record<string, string> } | undefined;
  const rzpOrder = event.payload?.order?.entity as { id?: string; notes?: Record<string, string>; status?: string } | undefined;
  const notes = payment?.notes || rzpOrder?.notes || {};
  const subOrderId = notes.subscriptionOrderId || notes.subscription_order_id || notes.orderId;
  const isPaid = event.event === 'payment.captured' || event.event === 'order.paid';
  const captured = !payment?.status || payment.status === 'captured' || payment.status === 'authorized';

  if (subOrderId && isPaid && captured && notes.kind === 'saas_subscription') {
    const admin = adminClient();
    if (!admin) return NextResponse.json({ received: true, activated: false });
    const { data: order } = await admin.from('subscription_orders').select('*').eq('id', subOrderId).maybeSingle();
    if (order && order.status !== 'paid') {
      const { data: plan } = order.plan_id ? await admin.from('plans').select('*').eq('id', order.plan_id).maybeSingle() : { data: null };
      const { data: coupon } = order.coupon_id ? await admin.from('coupons').select('*').eq('id', order.coupon_id).maybeSingle() : { data: null };
      await activateSubscription({
        admin, userId: order.user_id, orderId: order.id, plan: plan as never,
        customConfig: (order.custom_config_json || { addons: {} }) as never,
        provider: 'razorpay', paymentId: payment?.id || null, providerSubId: rzpOrder?.id || null,
        coupon: coupon as never, discount: Number(order.discount_amount || 0),
        amount: Number(order.amount), currency: order.currency,
      });
      await audit(admin, order.user_id, 'webhook.razorpay.paid', order.id, { payment_id: payment?.id });
    }
  }
  return NextResponse.json({ received: true });
}
