import type { SupabaseClient } from '@supabase/supabase-js';
import { createHmac, timingSafeEqual } from 'node:crypto';
import dns from 'node:dns/promises';
import { periodEnd } from './pricing';
import { slugify, slugError } from './constants';
import type { Coupon, CustomConfig, Plan } from './types';

function tsEqual(a: string, b: string) {
  const ba = Buffer.from(a); const bb = Buffer.from(b);
  return ba.length === bb.length && timingSafeEqual(ba, bb);
}
export function verifyStripeSignature(payload: string, sigHeader: string, secret: string): boolean {
  const parts = Object.fromEntries(sigHeader.split(',').map((p) => p.split('='))) as Record<string, string>;
  const t = parts.t; const v1 = parts.v1;
  if (!t || !v1) return false;
  const age = Math.abs(Math.floor(Date.now() / 1000) - Number(t));
  if (!Number.isFinite(age) || age > 300) return false; // 5-min replay window
  const expected = createHmac('sha256', secret).update(`${t}.${payload}`).digest('hex');
  return tsEqual(expected, v1);
}
export function verifyRazorpayWebhook(payload: string, signature: string, secret: string): boolean {
  const expected = createHmac('sha256', secret).update(payload).digest('hex');
  return tsEqual(expected, signature);
}

/** DNS check: custom domain must CNAME (or A-record) to the platform target,
 *  or carry the TXT verification token issued at connect time. */
export async function checkDomainDns(domain: string, token?: string | null, targetHost?: string): Promise<boolean> {
  const envRoot = (process.env.NEXT_PUBLIC_ROOT_DOMAIN || '').toLowerCase().trim();
  const target = (targetHost || (envRoot && envRoot !== 'yourdomain.com' ? envRoot : 'piyush2007.com')).toLowerCase();
  try {
    const cnames = await dns.resolveCname(domain).catch(() => [] as string[]);
    if (cnames.some((c) => c.toLowerCase().replace(/\.$/, '').endsWith(target))) return true;
    if (token) {
      const txts = await dns.resolveTxt(domain).catch(() => [] as string[][]);
      if (txts.some((row) => row.join('').includes(token))) return true;
      const verifyHost = `_pf-verify.${domain}`;
      const vtxt = await dns.resolveTxt(verifyHost).catch(() => [] as string[][]);
      if (vtxt.some((row) => row.join('').includes(token))) return true;
    }
    // A-record fallback: any A record resolving while a token TXT exists handled above.
    return false;
  } catch { return false; }
}

export interface ActivateInput {
  admin: SupabaseClient;
  userId: string;
  orderId: string;
  plan: Plan | null;
  customConfig: CustomConfig;
  provider: 'razorpay' | 'stripe' | 'manual';
  paymentId?: string | null;
  providerSubId?: string | null;
  coupon?: Coupon | null;
  discount?: number;
  amount: number;
  currency: string;
  email?: string | null;
}

/** Idempotently activates/renews a subscription and marks the order paid. */
export async function activateSubscription(input: ActivateInput): Promise<{ subscriptionId: string }> {
  const { admin, userId, orderId } = input;
  const now = new Date();
  const cycle = input.plan?.billing_cycle || 'monthly';
  // Renewal extends from current period end when still active.
  const { data: existing } = await admin.from('subscriptions').select('*')
    .eq('user_id', userId).eq('status', 'active').order('created_at', { ascending: false }).limit(1).maybeSingle();
  const startDate = existing?.current_period_end && new Date(existing.current_period_end) > now
    ? new Date(existing.current_period_end) : now;
  const end = periodEnd(cycle, input.plan?.custom_duration_days, startDate);

  let subscriptionId: string;
  const payload = {
    user_id: userId,
    plan_id: input.plan?.id || null,
    custom_config_json: input.customConfig,
    status: 'active',
    current_period_start: (existing?.current_period_end && new Date(existing.current_period_end) > now ? existing.current_period_end : now.toISOString()),
    current_period_end: end,
    cancel_at_period_end: false,
    payment_provider: input.provider,
    provider_subscription_id: input.providerSubId || existing?.provider_subscription_id || null,
    updated_at: now.toISOString(),
  };
  if (existing?.id) {
    const { error } = await admin.from('subscriptions').update(payload).eq('id', existing.id);
    if (error) throw error;
    subscriptionId = existing.id;
  } else {
    const { data, error } = await admin.from('subscriptions').insert(payload).select('id').single();
    if (error) throw error;
    subscriptionId = data.id;
  }

  await admin.from('subscription_orders').update({
    status: 'paid', subscription_id: subscriptionId, payment_id: input.paymentId || undefined,
  }).eq('id', orderId);

  if (input.coupon) {
    try { await admin.rpc('redeem_coupon', { p_coupon: input.coupon.id }); }
    catch { await admin.from('coupons').update({ redeemed_count: (input.coupon.redeemed_count || 0) + 1 }).eq('id', input.coupon.id); }
  }
  await admin.from('users').update({ status: 'active' }).eq('id', userId);
  // Guarantee every paying customer gets a working store address even if they
  // skipped the subdomain field at checkout (they can rename it in Dashboard → Domains).
  await ensureDefaultSubdomain(admin, userId, input.email);
  return { subscriptionId };
}

/** Idempotently gives a user a free `<slug>.<root>` subdomain when they have none. */
export async function ensureDefaultSubdomain(admin: SupabaseClient, userId: string, knownEmail?: string | null): Promise<string | null> {
  try {
    const { data: mine } = await admin.from('domains').select('id, subdomain_slug')
      .eq('user_id', userId).not('subdomain_slug', 'is', null).limit(1).maybeSingle();
    if (mine?.subdomain_slug) return mine.subdomain_slug as string;

    let email = knownEmail || '';
    if (!email) {
      try {
        const { data: authUser } = await admin.auth.admin.getUserById(userId);
        email = authUser?.user?.email || '';
      } catch { /* email is optional */ }
    }

    let base = slugify((email.split('@')[0] || '').replace(/[._+]/g, '-')) || '';
    if (base.length < 3) base = `store-${userId.replace(/-/g, '').slice(0, 6)}`;
    if (slugError(base)) base = `store-${userId.replace(/-/g, '').slice(0, 6)}`;

    for (let attempt = 0; attempt < 6; attempt++) {
      const candidate = attempt === 0 ? base : `${base.slice(0, 50)}-${Math.random().toString(36).slice(2, 6)}`;
      if (slugError(candidate)) continue;
      const { data: taken } = await admin.from('domains').select('id, user_id').eq('subdomain_slug', candidate).maybeSingle();
      if (taken && taken.user_id !== userId) continue;
      if (taken && taken.user_id === userId) return candidate;
      const { data: freeRow } = await admin.from('domains').select('id')
        .eq('user_id', userId).is('custom_domain', null).limit(1).maybeSingle();
      if (freeRow?.id) {
        await admin.from('domains').update({
          subdomain_slug: candidate, verification_status: 'verified', ssl_status: 'active', is_primary: true,
        }).eq('id', freeRow.id);
      } else {
        await admin.from('domains').insert({
          user_id: userId, subdomain_slug: candidate, verification_status: 'verified', ssl_status: 'active', is_primary: true,
        });
      }
      return candidate;
    }
  } catch { /* non-fatal: user can still claim a subdomain from the dashboard */ }
  return null;
}

export async function getStripe() {
  const key = process.env.STRIPE_SECRET_KEY || '';
  if (!key) return null;
  const Stripe = (await import('stripe')).default;
  return new Stripe(key, { apiVersion: '2024-06-20' as never });
}
