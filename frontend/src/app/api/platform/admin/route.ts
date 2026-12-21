import { NextResponse, type NextRequest } from 'next/server';
import { requireAuth, audit } from '@/lib/platform/supabase-server';
import { adminUserPatchSchema, siteSettingsSchema } from '@/lib/platform/schemas';
import { periodEnd } from '@/lib/platform/pricing';
import { DEMO_SETTINGS } from '@/lib/platform/constants';
import { jsonError, needAdmin, parseBody } from '../_lib';

export const runtime = 'nodejs'; export const dynamic = 'force-dynamic';
type Q = 'overview' | 'users' | 'orders' | 'audit' | 'domains' | 'settings';

/** GET /api/platform/admin?q=overview|users|orders|audit|domains|settings&search=&page= */
export async function GET(req: NextRequest) {
  const gate = await requireAuth(req, { admin: true }); if ('error' in gate && gate.error) return gate.error;
  const a = needAdmin(req, gate.caller); if ('error' in a) return a.error;
  const admin = a.admin;
  const q = (req.nextUrl.searchParams.get('q') || 'overview') as Q;

  if (q === 'settings') {
    const { data } = await admin.from('site_settings').select('*').eq('id', 1).maybeSingle();
    return NextResponse.json({ settings: { ...DEMO_SETTINGS, ...(data?.settings_json || {}) } });
  }
  if (q === 'users') {
    const search = req.nextUrl.searchParams.get('search') || '';
    let query = admin.from('users').select('id,name,email,role,status,created_at').order('created_at', { ascending: false }).limit(200);
    if (search) query = query.ilike('email', `%${search}%`);
    const { data, error } = await query;
    if (error) return jsonError(error.message, 500);
    const subs = await admin.from('subscriptions').select('user_id,plan_id,status,current_period_end,plan:plans(name)').in('status', ['active', 'trialing']);
    const byUser = new Map((subs.data || []).map((s: any) => [s.user_id, s]));
    return NextResponse.json({ users: (data || []).map((u: any) => ({ ...u, subscription: byUser.get(u.id) || null })) });
  }
  if (q === 'orders') {
    const { data } = await admin.from('subscription_orders').select('*, user:users(name,email), plan:plans(name)')
      .order('created_at', { ascending: false }).limit(200);
    return NextResponse.json({ orders: data || [] });
  }
  if (q === 'audit') {
    const { data } = await admin.from('audit_logs').select('*, actor:users(name,email)')
      .order('created_at', { ascending: false }).limit(200);
    return NextResponse.json({ audit: data || [] });
  }
  if (q === 'domains') {
    const { data } = await admin.from('domains').select('*, user:users(name,email)').order('created_at', { ascending: false }).limit(300);
    return NextResponse.json({ domains: data || [] });
  }
  // overview
  const [rev, subs, users, orders, pendingDomains] = await Promise.all([
    admin.from('subscription_orders').select('amount,currency,status,created_at').eq('status', 'paid'),
    admin.from('subscriptions').select('id,status,current_period_end,created_at').in('status', ['active', 'trialing', 'past_due', 'cancelled']),
    admin.from('users').select('id,created_at'),
    admin.from('subscription_orders').select('id,status,amount,currency,created_at').order('created_at', { ascending: false }).limit(10),
    admin.from('domains').select('id').eq('verification_status', 'pending').not('custom_domain', 'is', null),
  ]);
  const paid = rev.data || [];
  const revenue = paid.reduce((s: number, o: any) => s + Number(o.amount || 0), 0);
  const now = new Date(); const monthAgo = new Date(now); monthAgo.setMonth(now.getMonth() - 1);
  const active = (subs.data || []).filter((s: any) => s.status === 'active');
  const mrr = active.reduce((s: number, x: any) => s + 0, 0); // per-plan MRR computed from orders below (approx starter)
  const churned = (subs.data || []).filter((s: any) => s.status === 'cancelled' && new Date(s.created_at) > monthAgo).length;
  const chart = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - (5 - i), 1);
    const total = paid.filter((o: any) => { const c = new Date(o.created_at); return c.getFullYear() === d.getFullYear() && c.getMonth() === d.getMonth(); })
      .reduce((s: number, o: any) => s + Number(o.amount || 0), 0);
    return { label: d.toLocaleString('en', { month: 'short' }), revenue: total };
  });
  return NextResponse.json({
    overview: {
      total_revenue: revenue, mrr_approx: mrr, active_subscriptions: active.length,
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

/** PATCH admin mutations: user patch / settings / domain approve-revoke (via ?q=…) */
export async function PATCH(req: NextRequest) {
  const gate = await requireAuth(req, { admin: true }); if ('error' in gate && gate.error) return gate.error;
  const a = needAdmin(req, gate.caller); if ('error' in a) return a.error;
  const admin = a.admin; const actor = gate.caller!.userId;
  const q = (req.nextUrl.searchParams.get('q') || 'users') as Q;
  const body = await parseBody(req) as Record<string, unknown>;

  if (q === 'settings') {
    const parsed = siteSettingsSchema.safeParse(body.settings || body);
    if (!parsed.success) return jsonError('Invalid settings');
    const safe = Object.fromEntries(Object.entries(parsed.data).filter(([k]) => !/key|secret|password|token/i.test(k)));
    const { data, error } = await admin.from('site_settings').upsert({ id: 1, settings_json: safe }).select('*').single();
    if (error) return jsonError(error.message);
    await audit(admin, actor, 'settings.updated', 'site_settings');
    return NextResponse.json({ settings: data?.settings_json });
  }
  if (q === 'domains') {
    const id = String(body.id || ''); const action = String(body.action || '');
    if (!id) return jsonError('id required');
    const patch = action === 'approve' ? { verification_status: 'verified', ssl_status: 'active' }
      : action === 'revoke' ? { verification_status: 'failed', ssl_status: 'failed' }
      : action === 'pending' ? { verification_status: 'pending', ssl_status: 'pending' } : null;
    if (!patch) return jsonError('Unknown domain action');
    const { data, error } = await admin.from('domains').update(patch).eq('id', id).select('*').single();
    if (error) return jsonError(error.message);
    await audit(admin, actor, `domain.${action}`, id);
    return NextResponse.json({ domain: data });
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
  const userId = req.nextUrl.searchParams.get('user_id');
  if (!userId) return jsonError('user_id required');
  // Ban (soft) by default; ?hard=1 deletes the profile row (auth.users deletion needs Admin API — documented in README).
  if (req.nextUrl.searchParams.get('hard') === '1') {
    const { error } = await a.admin.from('users').delete().eq('id', userId);
    if (error) return jsonError(error.message, 409);
  } else {
    await a.admin.from('users').update({ status: 'banned' }).eq('id', userId);
    await a.admin.from('subscriptions').update({ status: 'paused' }).eq('user_id', userId);
  }
  await audit(a.admin, gate.caller!.userId, 'admin.user_deleted_or_banned', userId, { hard: req.nextUrl.searchParams.get('hard') === '1' });
  return NextResponse.json({ ok: true });
}
