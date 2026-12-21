import { NextResponse, type NextRequest } from 'next/server';
import { requireAuth, audit } from '@/lib/platform/supabase-server';
import { jsonError, needAdmin, parseBody } from '../_lib';

export const runtime = 'nodejs'; export const dynamic = 'force-dynamic';

/** POST { action:'cancel' } cancel at period end | { action:'reactivate' } | { action:'downgrade_schedule', plan_id } */
export async function POST(req: NextRequest) {
  const gate = await requireAuth(req); if ('error' in gate && gate.error) return gate.error;
  const a = needAdmin(req, gate.caller); if ('error' in a) return a.error;
  const admin = a.admin; const uid = gate.caller!.userId;
  const body = await parseBody(req) as Record<string, unknown>;
  const { data: sub } = await admin.from('subscriptions').select('*').eq('user_id', uid)
    .in('status', ['active', 'trialing', 'past_due']).order('created_at', { ascending: false }).limit(1).maybeSingle();
  if (!sub) return jsonError('No active subscription', 404);

  if (body.action === 'cancel') {
    const { data, error } = await admin.from('subscriptions').update({ cancel_at_period_end: true, status: 'cancelled' }).eq('id', sub.id).select('*').single();
    if (error) return jsonError(error.message);
    await audit(admin, uid, 'subscription.cancelled', sub.id);
    // Note: status flips now in this starter; period-end enforcement: keep access until current_period_end is checked by /me & storefront gates.
    return NextResponse.json({ subscription: data });
  }
  if (body.action === 'cancel_immediate') {
    const { data } = await admin.from('subscriptions').update({ status: 'cancelled', current_period_end: new Date().toISOString() }).eq('id', sub.id).select('*').single();
    await audit(admin, uid, 'subscription.cancelled_immediate', sub.id);
    return NextResponse.json({ subscription: data });
  }
  if (body.action === 'reactivate') {
    const { data } = await admin.from('subscriptions').update({ cancel_at_period_end: false, status: 'active' }).eq('id', sub.id).select('*').single();
    await audit(admin, uid, 'subscription.reactivated', sub.id);
    return NextResponse.json({ subscription: data });
  }
  if (body.action === 'downgrade_schedule') {
    const planId = String(body.plan_id || '');
    if (!planId) return jsonError('plan_id required');
    const cfg = { ...((sub.custom_config_json as Record<string, unknown>) || {}), scheduled_plan_id: planId, scheduled_at: new Date().toISOString() };
    const { data } = await admin.from('subscriptions').update({ custom_config_json: cfg }).eq('id', sub.id).select('*').single();
    await audit(admin, uid, 'subscription.downgrade_scheduled', sub.id, { plan_id: planId });
    return NextResponse.json({ subscription: data, note: 'New plan applies at the next renewal. Use Checkout to upgrade/renew immediately.' });
  }
  return jsonError('Unknown action');
}
