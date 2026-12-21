import { NextResponse, type NextRequest } from 'next/server';
import { requireAuth, audit } from '@/lib/platform/supabase-server';
import { jsonError, needAdmin, parseBody } from '../../_lib';

export const runtime = 'nodejs'; export const dynamic = 'force-dynamic';

/**
 * POST { user_id } — super-admin only.
 * Returns a read-model of the target account for support previews.
 * This does NOT mint a session for the target: every write API still
 * requires the caller's own credentials + role, so impersonation here
 * is read-only by design (see README "Impersonation").
 */
export async function POST(req: NextRequest) {
  const gate = await requireAuth(req, { admin: true }); if ('error' in gate && gate.error) return gate.error;
  const a = needAdmin(req, gate.caller); if ('error' in a) return a.error;
  const { user_id } = (await parseBody(req)) as { user_id?: string };
  if (!user_id) return jsonError('user_id required');
  const admin = a.admin;
  const [user, sub, domains, orders] = await Promise.all([
    admin.from('users').select('*').eq('id', user_id).maybeSingle(),
    admin.from('subscriptions').select('*, plan:plans(*)').eq('user_id', user_id).order('created_at', { ascending: false }).limit(1).maybeSingle(),
    admin.from('domains').select('*').eq('user_id', user_id),
    admin.from('subscription_orders').select('*').eq('user_id', user_id).order('created_at', { ascending: false }).limit(20),
  ]);
  if (!user.data) return jsonError('User not found', 404);
  await audit(admin, gate.caller!.userId, 'admin.impersonate_preview', user_id);
  return NextResponse.json({ user: user.data, subscription: sub.data, domains: domains.data || [], orders: orders.data || [], read_only: true });
}
