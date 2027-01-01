import { NextResponse, type NextRequest } from 'next/server';
import { requireAuth, audit } from '@/lib/platform/supabase-server';
import { adminUserPatchSchema, siteSettingsSchema, planSchema, addonSchema, couponSchema } from '@/lib/platform/schemas';
import { periodEnd } from '@/lib/platform/pricing';
import { DEMO_SETTINGS, DEMO_PLANS, DEMO_ADDONS } from '@/lib/platform/constants';
import { cacheDel } from '@/lib/cache';
import { jsonError, needAdmin, parseBody } from '../_lib';

export const runtime = 'nodejs'; export const dynamic = 'force-dynamic';
type Q =
  | 'overview' | 'users' | 'orders' | 'audit' | 'domains' | 'settings'
  | 'plans' | 'addons' | 'coupons' | 'reserved-slugs' | 'cache' | 'invites';

/** Secret settings are stored in the admin-only `platform_secrets` table because
 *  `site_settings` is world-readable for public storefront theming. */
const SECRET_KEYS = [
  'razorpay_key_secret',
  'razorpay_webhook_secret',
  'stripe_secret_key',
  'stripe_webhook_secret',
  'smtp_pass',
  'recaptcha_secret_key',
];
const SECRET_MASK = '********';

function isSecretKey(key: string): boolean {
  return SECRET_KEYS.includes(key) || /(_secret|_password|_pass|_api_key|_private_key|_token)$/i.test(key);
}

function stripSecrets<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  return Object.fromEntries(Object.entries(obj || {}).filter(([k]) => !isSecretKey(k)));
}

async function readSecretFlags(admin: any): Promise<Record<string, boolean>> {
  try {
    const { data } = await admin.from('platform_secrets').select('key');
    return Object.fromEntries((data || []).map((row: any) => [row.key, true]));
  } catch { return {}; }
}

async function currentSettings(admin: any) {
  const { data } = await admin.from('site_settings').select('settings_json').eq('id', 1).maybeSingle();
  const stored = stripSecrets((data as any)?.settings_json || {});
  return { ...DEMO_SETTINGS, ...stored };
}

/** Normalize plan/addon JSON columns that may arrive as JSON strings from forms. */
function parseJsonFields(body: Record<string, unknown>, fields: string[]): Record<string, unknown> {
  const out: Record<string, unknown> = { ...body };
  for (const f of fields) {
    const v = out[f];
    if (typeof v === 'string') {
      try { out[f] = JSON.parse(v); } catch { /* leave for schema validation */ }
    }
    if (out[f] == null) delete out[f];
  }
  return out;
}

function cleanSearch(v: string): string {
  return v.replace(/[,%()]/g, ' ').trim();
}

const slugPattern = /^[a-z0-9](?:[a-z0-9-]{1,61}[a-z0-9])$/;

/** GET /api/platform/admin?q=overview|users|orders|audit|domains|settings|plans|addons|coupons|reserved-slugs&search=&page= */
export async function GET(req: NextRequest) {
  const gate = await requireAuth(req, { admin: true }); if ('error' in gate && gate.error) return gate.error;
  const a = needAdmin(req, gate.caller); if ('error' in a) return a.error;
  const admin = a.admin;
  const q = (req.nextUrl.searchParams.get('q') || 'overview') as Q;
  const sp = req.nextUrl.searchParams;

  if (q === 'settings') {
    const settings = await currentSettings(admin);
    const flags = await readSecretFlags(admin);
    for (const key of SECRET_KEYS) (settings as Record<string, unknown>)[key] = '';
    return NextResponse.json({ settings, secrets_set: flags });
  }
  if (q === 'plans') {
    const { data, error } = await admin.from('plans').select('*').order('sort_order').order('created_at');
    if (error) return jsonError(error.message, 500);
    return NextResponse.json({ plans: data?.length ? data : DEMO_PLANS });
  }
  if (q === 'addons') {
    const { data, error } = await admin.from('addon_modules').select('*').order('sort_order');
    if (error) return jsonError(error.message, 500);
    return NextResponse.json({ addons: data?.length ? data : DEMO_ADDONS });
  }
  if (q === 'coupons') {
    const { data, error } = await admin.from('coupons').select('*').order('created_at', { ascending: false });
    if (error) return jsonError(error.message, 500);
    return NextResponse.json({ coupons: data || [] });
  }
  if (q === 'invites') {
    const { data, error } = await admin.from('platform_invites').select('*').order('created_at', { ascending: false }).limit(100);
    if (error) return jsonError(error.message, 500);
    return NextResponse.json({ invites: data || [] });
  }
  if (q === 'reserved-slugs') {
    const { data, error } = await admin.from('reserved_slugs').select('*').order('slug');
    if (error) return jsonError(error.message, 500);
    return NextResponse.json({ slugs: data || [] });
  }
  if (q === 'users') {
    const search = cleanSearch(sp.get('search') || '');
    const status = sp.get('status') || '';
    const role = sp.get('role') || '';
    const page = Math.max(1, Number(sp.get('page') || 1));
    const perPage = 20;
    let query = admin.from('users')
      .select('id,name,email,role,status,created_at', { count: 'exact' })
      .order('created_at', { ascending: false })
      .range((page - 1) * perPage, page * perPage - 1);
    if (search) query = query.or(`name.ilike.%${search}%,email.ilike.%${search}%`);
    if (status && status !== 'all') query = query.eq('status', status);
    if (role && role !== 'all') query = query.eq('role', role);
    const { data, error, count } = await query;
    if (error) return jsonError(error.message, 500);
    const subs = await admin.from('subscriptions').select('user_id,plan_id,status,current_period_end,plan:plans(name)').in('status', ['active', 'trialing', 'past_due']);
    const byUser = new Map((subs.data || []).map((s: any) => [s.user_id, s]));
    return NextResponse.json({
      users: (data || []).map((u: any) => ({ ...u, subscription: byUser.get(u.id) || null })),
      total: count ?? (data || []).length,
    });
  }
  if (q === 'orders') {
    const status = sp.get('status') || '';
    let query = admin.from('subscription_orders').select('*, user:users(name,email), plan:plans(name)')
      .order('created_at', { ascending: false }).limit(300);
    if (status && status !== 'all') query = query.eq('status', status);
    const { data, error } = await query;
    if (error) return jsonError(error.message, 500);
    return NextResponse.json({ orders: data || [] });
  }
  if (q === 'audit') {
    if (sp.get('filters') === 'true') {
      const [actorsRes, actionsRes] = await Promise.all([
        admin.from('users').select('id,name,email').order('name'),
        admin.from('audit_logs').select('action').limit(2000),
      ]);
      const actions = Array.from(new Set((actionsRes.data || []).map((r: any) => r.action).filter(Boolean))).sort();
      return NextResponse.json({ actors: actorsRes.data || [], actions });
    }
    const search = cleanSearch(sp.get('search') || '');
    const action = sp.get('action') || '';
    const actor = sp.get('actor') || '';
    const dateFrom = sp.get('date_from') || '';
    const dateTo = sp.get('date_to') || '';
    const page = Math.max(1, Number(sp.get('page') || 1));
    const perPage = 50;
    let query = admin.from('audit_logs').select('*, actor:users(name,email)', { count: 'exact' });
    if (search) query = query.or(`action.ilike.%${search}%,target.ilike.%${search}%`);
    if (action && action !== 'all') query = query.eq('action', action);
    if (actor && actor !== 'all') query = query.eq('actor_id', actor);
    if (dateFrom) { const d = new Date(dateFrom); if (!Number.isNaN(d.getTime())) query = query.gte('created_at', d.toISOString()); }
    if (dateTo) {
      const d = new Date(dateTo); if (!Number.isNaN(d.getTime())) {
        d.setHours(23, 59, 59, 999);
        query = query.lte('created_at', d.toISOString());
      }
    }
    const { data, error, count } = await query
      .order('created_at', { ascending: false })
      .range((page - 1) * perPage, page * perPage - 1);
    if (error) return jsonError(error.message, 500);
    return NextResponse.json({ audit: data || [], total: count ?? (data || []).length });
  }
  if (q === 'domains') {
    const search = cleanSearch(sp.get('search') || '');
    const status = sp.get('status') || '';
    let query = admin.from('domains').select('*, user:users(name,email)').order('created_at', { ascending: false }).limit(300);
    if (search) query = query.or(`subdomain_slug.ilike.%${search}%,custom_domain.ilike.%${search}%`);
    if (status && status !== 'all') query = query.eq('verification_status', status);
    const { data, error } = await query;
    if (error) return jsonError(error.message, 500);
    return NextResponse.json({ domains: data || [] });
  }
  // overview
  const [rev, subs, users, orders, pendingDomains, plansRes] = await Promise.all([
    admin.from('subscription_orders').select('amount,currency,status,created_at').eq('status', 'paid'),
    admin.from('subscriptions').select('id,plan_id,status,current_period_end,created_at').in('status', ['active', 'trialing', 'past_due', 'cancelled']),
    admin.from('users').select('id,created_at'),
    admin.from('subscription_orders').select('id,status,amount,currency,created_at').order('created_at', { ascending: false }).limit(10),
    admin.from('domains').select('id').eq('verification_status', 'pending').not('custom_domain', 'is', null),
    admin.from('plans').select('id,price,billing_cycle'),
  ]);
  const paid = rev.data || [];
  const revenue = paid.reduce((s: number, o: any) => s + Number(o.amount || 0), 0);
  const now = new Date(); const monthAgo = new Date(now); monthAgo.setMonth(now.getMonth() - 1);
  const active = (subs.data || []).filter((s: any) => s.status === 'active' || s.status === 'trialing');
  const planById = new Map<string, any>((plansRes.data || []).map((p: any) => [p.id, p]));
  const mrr = active.reduce((sum: number, s: any) => {
    const p = planById.get(s.plan_id); if (!p) return sum;
    const price = Number(p.price || 0);
    if (p.billing_cycle === 'yearly') return sum + price / 12;
    if (p.billing_cycle === 'monthly') return sum + price;
    if (p.billing_cycle === 'custom') return sum + price;
    return sum;
  }, 0);
  const churned = (subs.data || []).filter((s: any) => s.status === 'cancelled' && new Date(s.created_at) > monthAgo).length;
  const chart = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - (5 - i), 1);
    const total = paid.filter((o: any) => { const c = new Date(o.created_at); return c.getFullYear() === d.getFullYear() && c.getMonth() === d.getMonth(); })
      .reduce((s: number, o: any) => s + Number(o.amount || 0), 0);
    return { label: d.toLocaleString('en', { month: 'short' }), revenue: total };
  });
  return NextResponse.json({
    overview: {
      total_revenue: revenue, mrr_approx: Math.round(mrr), active_subscriptions: active.length,
      total_subscriptions: (subs.data || []).length, signups: (users.data || []).length,
      new_signups_30d: (users.data || []).filter((u: any) => new Date(u.created_at) > monthAgo).length,
      churned_30d: churned, paid_orders: paid.length,
      churn_rate: (subs.data || []).length ? Math.round((churned / Math.max(1, (subs.data || []).length)) * 1000) / 10 : 0,
      pending_domain_verifications: pendingDomains.count ?? (pendingDomains.data || []).length,
      revenue_by_month: chart, recent_orders: orders.data || [],
      currency: paid[0]?.currency || 'INR',
    },
  });
}

/** POST admin actions: create plan / addon / coupon / reserved slug, bulk activate, clear cache */
export async function POST(req: NextRequest) {
  const gate = await requireAuth(req, { admin: true }); if ('error' in gate && gate.error) return gate.error;
  const a = needAdmin(req, gate.caller); if ('error' in a) return a.error;
  const admin = a.admin; const actor = gate.caller!.userId;
  const sp = req.nextUrl.searchParams;
  const q = (sp.get('q') || '') as Q;
  const body = await parseBody(req) as Record<string, unknown>;

  if (q === 'plans') {
    if (sp.get('bulk') === 'activate') {
      const { error } = await admin.from('plans').update({ is_active: true, updated_at: new Date().toISOString() }).neq('id', '00000000-0000-0000-0000-000000000000');
      if (error) return jsonError(error.message, 500);
      await cacheDel('plans:active:v1');
      await audit(admin, actor, 'plan.bulk_activated', null);
      return NextResponse.json({ ok: true });
    }
    const parsed = planSchema.safeParse(parseJsonFields(body, ['limits_json', 'features_json']));
    if (!parsed.success) return jsonError(parsed.error.issues.map((i) => i.message).join('; '));
    const payload: Record<string, unknown> = { ...parsed.data, updated_at: new Date().toISOString() };
    delete payload.created_at;
    const { data, error } = await admin.from('plans').insert(payload).select('*').single();
    if (error) return jsonError(error.message.includes('duplicate') ? 'Slug already exists' : error.message, 409);
    await cacheDel('plans:active:v1');
    await audit(admin, actor, 'plan.created', data.id, { slug: data.slug });
    return NextResponse.json({ plan: data }, { status: 201 });
  }
  if (q === 'addons') {
    if (sp.get('bulk') === 'activate') {
      const { error } = await admin.from('addon_modules').update({ is_active: true, updated_at: new Date().toISOString() }).neq('id', '00000000-0000-0000-0000-000000000000');
      if (error) return jsonError(error.message, 500);
      await audit(admin, actor, 'addon.bulk_activated', null);
      return NextResponse.json({ ok: true });
    }
    const parsed = addonSchema.safeParse(body);
    if (!parsed.success) return jsonError(parsed.error.issues.map((i) => i.message).join('; '));
    const { data, error } = await admin.from('addon_modules').insert(parsed.data).select('*').single();
    if (error) return jsonError(error.message.includes('duplicate') ? 'Add-on key already exists' : error.message, 409);
    await audit(admin, actor, 'addon.created', data.id, { key: data.key });
    return NextResponse.json({ addon: data }, { status: 201 });
  }
  if (q === 'coupons') {
    const normalized = { ...body, code: String(body.code || '').trim().toUpperCase(), expires_at: body.expires_at ? body.expires_at : null, plan_ids: body.plan_ids || [] };
    const parsed = couponSchema.safeParse(normalized);
    if (!parsed.success) return jsonError(parsed.error.issues.map((i) => i.message).join('; '));
    const { data, error } = await admin.from('coupons').insert(parsed.data).select('*').single();
    if (error) return jsonError(error.message.includes('duplicate') ? 'Coupon code already exists' : error.message, 409);
    await audit(admin, actor, 'coupon.created', data.id, { code: data.code });
    return NextResponse.json({ coupon: data }, { status: 201 });
  }
  if (q === 'reserved-slugs') {
    const slug = String(body.slug || '').trim().toLowerCase();
    if (!slugPattern.test(slug)) return jsonError('Slug must be 3-63 lowercase letters, numbers or hyphens');
    const payload = {
      slug,
      category: String(body.category || 'custom').trim() || 'custom',
      description: body.description ? String(body.description).trim().slice(0, 300) : null,
      is_system: false,
    };
    const { data, error } = await admin.from('reserved_slugs').insert(payload).select('*').single();
    if (error) return jsonError(error.message.includes('duplicate') || error.code === '23505' ? 'Slug is already reserved' : error.message, 409);
    await audit(admin, actor, 'reserved_slug.created', data.id, { slug });
    return NextResponse.json({ slug: data }, { status: 201 });
  }
  if (q === 'invites') {
    const email = String(body.email || '').trim().toLowerCase().slice(0, 200);
    const role = String(body.role || 'user');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return jsonError('Enter a valid email address');
    if (!['user', 'admin', 'super_admin'].includes(role)) return jsonError('Invalid role');
    const { data: existingUser } = await admin.from('users').select('id').ilike('email', email).maybeSingle();
    if (existingUser) return jsonError('A user with this email already exists', 409);
    const { data, error } = await admin.from('platform_invites').insert({ email, role, created_by: actor }).select('*').single();
    if (error) return jsonError(error.message, 500);
    await audit(admin, actor, 'invite.created', data.id, { email, role });
    return NextResponse.json({ invite: data }, { status: 201 });
  }
  if (q === 'cache') {
    await Promise.all([cacheDel('plans:active:v1')]);
    await audit(admin, actor, 'platform.cache_cleared', null);
    return NextResponse.json({ ok: true });
  }
  return jsonError('Unsupported admin action', 400);
}

/** PATCH admin mutations: user patch / settings / domains / plans / addons / orders / coupons / reserved slugs */
export async function PATCH(req: NextRequest) {
  const gate = await requireAuth(req, { admin: true }); if ('error' in gate && gate.error) return gate.error;
  const a = needAdmin(req, gate.caller); if ('error' in a) return a.error;
  const admin = a.admin; const actor = gate.caller!.userId;
  const q = (req.nextUrl.searchParams.get('q') || 'users') as Q;
  const body = await parseBody(req) as Record<string, unknown>;

  if (q === 'settings') {
    const raw = (body.settings && typeof body.settings === 'object' ? body.settings : body) as Record<string, unknown>;
    const parsed = siteSettingsSchema.safeParse(raw);
    if (!parsed.success) return jsonError(parsed.error.issues.map((i) => i.message).join('; '));
    const incoming = parsed.data as Record<string, unknown>;
    const existing = await currentSettings(admin);
    const merged = { ...stripSecrets(existing), ...stripSecrets(incoming) };
    const { data, error } = await admin.from('site_settings').upsert({ id: 1, settings_json: merged, updated_at: new Date().toISOString() }, { onConflict: 'id' }).select('*').single();
    if (error) return jsonError(error.message);
    let secretsUpdated = 0;
    for (const [key, value] of Object.entries(incoming)) {
      if (!isSecretKey(key) || typeof value !== 'string') continue;
      const val = value.trim();
      if (!val || val === SECRET_MASK) continue;
      const { error: secretError } = await admin.from('platform_secrets').upsert({ key, value: val, updated_at: new Date().toISOString() }, { onConflict: 'key' });
      if (!secretError) secretsUpdated++;
    }
    await audit(admin, actor, 'settings.updated', 'site_settings', { secrets_updated: secretsUpdated });
    const settings = await currentSettings(admin);
    const flags = await readSecretFlags(admin);
    for (const key of SECRET_KEYS) (settings as Record<string, unknown>)[key] = '';
    return NextResponse.json({ settings, secrets_set: flags });
  }
  if (q === 'domains') {
    const id = String(body.id || ''); const action = String(body.action || '');
    if (!id) return jsonError('id required');
    if (action === 'delete') {
      const { error } = await admin.from('domains').delete().eq('id', id);
      if (error) return jsonError(error.message);
      await audit(admin, actor, 'domain.deleted', id);
      return NextResponse.json({ deleted: true });
    }
    const patch = action === 'approve' ? { verification_status: 'verified', ssl_status: 'active' }
      : action === 'revoke' ? { verification_status: 'failed', ssl_status: 'failed' }
      : action === 'pending' ? { verification_status: 'pending', ssl_status: 'pending' }
      : action === 'suspend' ? { verification_status: 'failed', ssl_status: 'failed' }
      : action === 'activate' ? { verification_status: 'verified', ssl_status: 'active' } : null;
    if (!patch) return jsonError('Unknown domain action');
    const { data, error } = await admin.from('domains').update({ ...patch, updated_at: new Date().toISOString() }).eq('id', id).select('*').single();
    if (error) return jsonError(error.message);
    await audit(admin, actor, `domain.${action}`, id);
    return NextResponse.json({ domain: data });
  }
  if (q === 'plans') {
    const id = req.nextUrl.searchParams.get('id') || String(body.id || '');
    if (!id) return jsonError('id required');
    const parsed = planSchema.partial().safeParse(parseJsonFields(body, ['limits_json', 'features_json']));
    if (!parsed.success) return jsonError(parsed.error.issues.map((i) => i.message).join('; '));
    const patch = { ...parsed.data, updated_at: new Date().toISOString() };
    const { data, error } = await admin.from('plans').update(patch).eq('id', id).select('*').single();
    if (error) return jsonError(error.message.includes('duplicate') ? 'Slug already exists' : error.message, 409);
    await cacheDel('plans:active:v1');
    await audit(admin, actor, 'plan.updated', id, { slug: data.slug });
    return NextResponse.json({ plan: data });
  }
  if (q === 'addons') {
    const id = req.nextUrl.searchParams.get('id') || String(body.id || '');
    if (!id) return jsonError('id required');
    const parsed = addonSchema.partial().safeParse(body);
    if (!parsed.success) return jsonError(parsed.error.issues.map((i) => i.message).join('; '));
    const patch = { ...parsed.data, updated_at: new Date().toISOString() };
    const { data, error } = await admin.from('addon_modules').update(patch).eq('id', id).select('*').single();
    if (error) return jsonError(error.message.includes('duplicate') ? 'Add-on key already exists' : error.message, 409);
    await audit(admin, actor, 'addon.updated', id, { key: data.key });
    return NextResponse.json({ addon: data });
  }
  if (q === 'coupons') {
    const id = req.nextUrl.searchParams.get('id') || String(body.id || '');
    if (!id) return jsonError('id required');
    const { data: existingCoupon } = await admin.from('coupons').select('*').eq('id', id).maybeSingle();
    if (!existingCoupon) return jsonError('Coupon not found', 404);
    const patchBody: Record<string, unknown> = { ...body };
    delete patchBody.id;
    if (typeof patchBody.code === 'string') patchBody.code = patchBody.code.trim().toUpperCase();
    if (patchBody.expires_at === '') patchBody.expires_at = null;
    if (patchBody.plan_ids == null) patchBody.plan_ids = [];
    if (patchBody.max_redemptions === '') patchBody.max_redemptions = null;
    const mergedCoupon = {
      code: existingCoupon.code, description: existingCoupon.description,
      discount_type: existingCoupon.discount_type, discount_value: existingCoupon.discount_value,
      currency: existingCoupon.currency, max_redemptions: existingCoupon.max_redemptions,
      expires_at: existingCoupon.expires_at, is_active: existingCoupon.is_active,
      plan_ids: existingCoupon.plan_ids || [],
      ...patchBody,
    };
    const parsed = couponSchema.safeParse(mergedCoupon);
    if (!parsed.success) return jsonError(parsed.error.issues.map((i) => i.message).join('; '));
    const patch = { ...parsed.data, updated_at: new Date().toISOString() } as Record<string, unknown>;
    delete patch.created_at;
    const { data, error } = await admin.from('coupons').update(patch).eq('id', id).select('*').single();
    if (error) return jsonError(error.message.includes('duplicate') ? 'Coupon code already exists' : error.message, 409);
    await audit(admin, actor, 'coupon.updated', id, { code: data.code });
    return NextResponse.json({ coupon: data });
  }
  if (q === 'reserved-slugs') {
    const id = req.nextUrl.searchParams.get('id') || String(body.id || '');
    if (!id) return jsonError('id required');
    const patch: Record<string, unknown> = {};
    if (body.slug !== undefined) {
      const slug = String(body.slug || '').trim().toLowerCase();
      if (!slugPattern.test(slug)) return jsonError('Slug must be 3-63 lowercase letters, numbers or hyphens');
      patch.slug = slug;
    }
    if (body.category !== undefined) patch.category = String(body.category || 'custom').trim() || 'custom';
    if (body.description !== undefined) patch.description = body.description ? String(body.description).trim().slice(0, 300) : null;
    const { data, error } = await admin.from('reserved_slugs').update(patch).eq('id', id).select('*').single();
    if (error) return jsonError(error.message.includes('duplicate') ? 'Slug is already reserved' : error.message, 409);
    await audit(admin, actor, 'reserved_slug.updated', id, { slug: data.slug });
    return NextResponse.json({ slug: data });
  }
  if (q === 'orders') {
    const id = String(body.id || '');
    const status = String(body.status || '');
    if (!id) return jsonError('id required');
    if (!['pending', 'paid', 'failed', 'refunded', 'cancelled'].includes(status)) return jsonError('Invalid order status');
    const { data, error } = await admin.from('subscription_orders').update({ status, updated_at: new Date().toISOString() }).eq('id', id).select('*').single();
    if (error) return jsonError(error.message);
    await audit(admin, actor, 'order.status_updated', id, { status });
    return NextResponse.json({ order: data });
  }
  // users
  const parsed = adminUserPatchSchema.safeParse(body);
  if (!parsed.success) return jsonError(parsed.error.issues.map((i) => i.message).join('; '));
  const { user_id, status, role, plan_id, extend_days, custom_config_json } = parsed.data;
  const patch: Record<string, unknown> = {};
  if (status) patch.status = status;
  if (role) patch.role = role;
  if (Object.keys(patch).length) {
    const { error } = await admin.from('users').update(patch).eq('id', user_id);
    if (error) return jsonError(error.message);
  }
  if (plan_id !== undefined || extend_days || custom_config_json) {
    const { data: sub } = await admin.from('subscriptions').select('*').eq('user_id', user_id)
      .order('created_at', { ascending: false }).limit(1).maybeSingle();
    let plan: any = null;
    if (plan_id) { const r = await admin.from('plans').select('*').eq('id', plan_id).maybeSingle(); plan = r.data; }
    const now = new Date();
    const baseEnd = sub?.current_period_end && new Date(sub.current_period_end) > now ? new Date(sub.current_period_end) : now;
    if (extend_days) baseEnd.setDate(baseEnd.getDate() + extend_days);
    const end = extend_days ? baseEnd.toISOString() : periodEnd(plan?.billing_cycle || 'monthly', plan?.custom_duration_days, baseEnd);
    const payload = {
      user_id, plan_id: plan_id ?? sub?.plan_id ?? null,
      custom_config_json: custom_config_json ?? sub?.custom_config_json ?? {},
      status: 'active', current_period_start: sub?.current_period_start || now.toISOString(),
      current_period_end: end, payment_provider: 'manual',
    };
    if (sub) await admin.from('subscriptions').update(payload).eq('id', sub.id);
    else await admin.from('subscriptions').insert(payload);
  }
  await audit(admin, actor, 'admin.user_updated', user_id, parsed.data as Record<string, unknown>);
  const { data: user } = await admin.from('users').select('id,name,email,role,status').eq('id', user_id).single();
  return NextResponse.json({ user });
}

export async function DELETE(req: NextRequest) {
  const gate = await requireAuth(req, { admin: true }); if ('error' in gate && gate.error) return gate.error;
  const a = needAdmin(req, gate.caller); if ('error' in a) return a.error;
  const admin = a.admin; const actor = gate.caller!.userId;
  const sp = req.nextUrl.searchParams;
  const q = (sp.get('q') || 'users') as Q;
  const id = sp.get('id');

  if (q === 'plans') {
    if (!id) return jsonError('id required');
    const { error } = await admin.from('plans').delete().eq('id', id);
    if (error) return jsonError(error.message, 409);
    await cacheDel('plans:active:v1');
    await audit(admin, actor, 'plan.deleted', id);
    return NextResponse.json({ ok: true });
  }
  if (q === 'addons') {
    if (!id) return jsonError('id required');
    const { error } = await admin.from('addon_modules').delete().eq('id', id);
    if (error) return jsonError(error.message, 409);
    await audit(admin, actor, 'addon.deleted', id);
    return NextResponse.json({ ok: true });
  }
  if (q === 'coupons') {
    if (!id) return jsonError('id required');
    const { error } = await admin.from('coupons').delete().eq('id', id);
    if (error) return jsonError(error.message, 409);
    await audit(admin, actor, 'coupon.deleted', id);
    return NextResponse.json({ ok: true });
  }
  if (q === 'invites') {
    if (!id) return jsonError('id required');
    const { error } = await admin.from('platform_invites').delete().eq('id', id);
    if (error) return jsonError(error.message, 409);
    await audit(admin, actor, 'invite.revoked', id);
    return NextResponse.json({ ok: true });
  }
  if (q === 'reserved-slugs') {
    if (!id) return jsonError('id required');
    const { data: existing } = await admin.from('reserved_slugs').select('id,slug,is_system').eq('id', id).maybeSingle();
    if (existing?.is_system) return jsonError('System reserved slugs cannot be removed', 409);
    const { error } = await admin.from('reserved_slugs').delete().eq('id', id);
    if (error) return jsonError(error.message, 409);
    await audit(admin, actor, 'reserved_slug.deleted', id, { slug: existing?.slug });
    return NextResponse.json({ ok: true });
  }
  const userId = sp.get('user_id');
  if (!userId) return jsonError('user_id required');
  // Ban (soft) by default; ?hard=1 deletes the profile row (auth.users deletion needs Admin API — documented in README).
  if (sp.get('hard') === '1') {
    const { error } = await admin.from('users').delete().eq('id', userId);
    if (error) return jsonError(error.message, 409);
  } else {
    await admin.from('users').update({ status: 'banned' }).eq('id', userId);
    await admin.from('subscriptions').update({ status: 'paused' }).eq('user_id', userId);
  }
  await audit(admin, actor, 'admin.user_deleted_or_banned', userId, { hard: sp.get('hard') === '1' });
  return NextResponse.json({ ok: true });
}
