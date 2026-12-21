import { NextResponse, type NextRequest } from 'next/server';
import { requireAuth, audit } from '@/lib/platform/supabase-server';
import { checkoutSchema } from '@/lib/platform/schemas';
import { slugError, ROOT_DOMAIN } from '@/lib/platform/constants';
import { activateSubscription, getStripe } from '@/lib/platform/billing-server';
import { createRazorpayOrder, RazorpayConfigError } from '@/lib/razorpayServer';
import { jsonError, needAdmin, loadPricing, parseBody } from '../_lib';

export const runtime = 'nodejs'; export const dynamic = 'force-dynamic';

/**
 * POST /api/platform/checkout
 * Server recomputes the price from DB plans/addons/coupon — client amounts are never trusted.
 * Creates a pending subscription_order, then:
 *  - total 0            -> activates immediately (manual/free)
 *  - razorpay           -> returns Razorpay order for Checkout.js
 *  - stripe             -> returns a Checkout Session URL (price_data from server total)
 */
export async function POST(req: NextRequest) {
  const gate = await requireAuth(req); if ('error' in gate && gate.error) return gate.error;
  const a = needAdmin(req, gate.caller); if ('error' in a) return a.error;
  const admin = a.admin; const caller = gate.caller!;
  const parsed = checkoutSchema.safeParse(await parseBody(req));
  if (!parsed.success) return jsonError(parsed.error.issues.map((i) => i.message).join('; '));
  const { provider, plan_id, coupon_code, custom_config, subdomain_slug } = parsed.data;

  if (subdomain_slug) {
    const err = slugError(subdomain_slug);
    if (err) return jsonError(err);
    const { data: taken } = await admin.from('domains').select('id').eq('subdomain_slug', subdomain_slug).neq('user_id', caller.userId).maybeSingle();
    if (taken) return jsonError('Subdomain already taken');
  }

  let pricing;
  try { pricing = await loadPricing(admin, plan_id || custom_config.base_plan_id || null, custom_config as never, coupon_code); }
  catch (e) { return jsonError(e instanceof Error ? e.message : 'Pricing failed'); }
  const { plan, coupon, breakdown } = pricing;
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || new URL(req.url).origin).replace(/\/+$/, '');

  const { data: order, error } = await admin.from('subscription_orders').insert({
    user_id: caller.userId, plan_id: plan?.id || null, amount: breakdown.total,
    currency: breakdown.currency, coupon_id: coupon?.id || null, coupon_code: coupon?.code || null,
    discount_amount: breakdown.discount, payment_provider: breakdown.total === 0 ? 'manual' : provider,
    status: breakdown.total === 0 ? 'paid' : 'pending', custom_config_json: custom_config,
  }).select('*').single();
  if (error) return jsonError(error.message, 500);

  await audit(admin, caller.userId, 'checkout.created', order.id, { plan_id: plan?.id, provider, amount: breakdown.total });

  if (subdomain_slug) {
    const { data: existing } = await admin.from('domains').select('id').eq('user_id', caller.userId).eq('subdomain_slug', subdomain_slug).maybeSingle();
    if (!existing) {
      const { data: mine } = await admin.from('domains').select('id').eq('user_id', caller.userId).is('custom_domain', null).limit(1).maybeSingle();
      if (mine) await admin.from('domains').update({ subdomain_slug, verification_status: 'verified', ssl_status: 'active', is_primary: true }).eq('id', mine.id);
      else await admin.from('domains').insert({ user_id: caller.userId, subdomain_slug, verification_status: 'verified', ssl_status: 'active', is_primary: true });
    }
  }

  if (breakdown.total === 0) {
    const { subscriptionId } = await activateSubscription({
      admin, userId: caller.userId, orderId: order.id, plan: plan as never, customConfig: custom_config as never,
      provider: 'manual', coupon: coupon as never, discount: breakdown.discount, amount: 0, currency: breakdown.currency,
      email: caller.email,
    });
    return NextResponse.json({ order, subscription_id: subscriptionId, breakdown, activated: true, redirect: '/dashboard' });
  }

  // Local / demo checkout when no gateway keys are configured and the server
  // explicitly opts in with ALLOW_TEST_CHECKOUT=true. Never enabled by default.
  if (provider === 'manual') {
    if (process.env.ALLOW_TEST_CHECKOUT !== 'true') {
      return jsonError('Test checkout is disabled. Configure Razorpay or Stripe keys to accept payments.', 403);
    }
    const { subscriptionId } = await activateSubscription({
      admin, userId: caller.userId, orderId: order.id, plan: plan as never, customConfig: custom_config as never,
      provider: 'manual', paymentId: `test_${order.id.slice(0, 8)}_${Date.now().toString(36)}`,
      coupon: coupon as never, discount: breakdown.discount, amount: breakdown.total, currency: breakdown.currency,
      email: caller.email,
    });
    await audit(admin, caller.userId, 'payment.test_activated', order.id, { amount: breakdown.total });
    return NextResponse.json({ order: { ...order, status: 'paid', payment_provider: 'manual' }, subscription_id: subscriptionId, breakdown, activated: true, test_mode: true, redirect: '/dashboard' });
  }

  if (provider === 'razorpay') {
    try {
      const rzp = await createRazorpayOrder({
        amount: breakdown.total, currency: breakdown.currency,
        receipt: `sub_${order.id}`.slice(0, 40),
        notes: { orderId: order.id, subscriptionOrderId: order.id, userId: caller.userId, kind: 'saas_subscription' },
      });
      await admin.from('subscription_orders').update({ provider_order_id: rzp.id }).eq('id', order.id);
      return NextResponse.json({
        order: { ...order, provider_order_id: rzp.id }, breakdown, provider: 'razorpay',
        razorpay: { order_id: rzp.id, amount: rzp.amount, currency: rzp.currency },
      });
    } catch (e) {
      if (e instanceof RazorpayConfigError) return jsonError('Razorpay is not configured on the server (RAZORPAY_KEY_ID/SECRET missing).', 503);
      return jsonError(e instanceof Error ? e.message : 'Razorpay order failed', 502);
    }
  }

  // Stripe Checkout
  const stripe = await getStripe();
  if (!stripe) return jsonError('Stripe is not configured on the server (STRIPE_SECRET_KEY missing).', 503);
  try {
    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      line_items: [{
        quantity: 1,
        price_data: {
          currency: breakdown.currency.toLowerCase(),
          unit_amount: Math.round(breakdown.total * 100),
          product_data: { name: plan ? `${plan.name} plan` : 'Custom plan', description: `Subscription order ${order.id.slice(0, 8)}` },
        },
      }],
      success_url: `${siteUrl}/dashboard/billing?checkout=success&order=${order.id}`,
      cancel_url: `${siteUrl}/subscribe?checkout=cancelled&order=${order.id}`,
      metadata: { subscription_order_id: order.id, user_id: caller.userId, kind: 'saas_subscription' },
      payment_intent_data: { metadata: { subscription_order_id: order.id } },
    });
    await admin.from('subscription_orders').update({ provider_order_id: session.id }).eq('id', order.id);
    return NextResponse.json({ order, breakdown, provider: 'stripe', checkout_url: session.url, session_id: session.id });
  } catch (e) {
    return jsonError(e instanceof Error ? e.message : 'Stripe session failed', 502);
  }
}
export { ROOT_DOMAIN };
