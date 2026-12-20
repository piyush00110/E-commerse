import { NextResponse, type NextRequest } from 'next/server';
import { requireAuth, adminClient } from '@/lib/platform/supabase-server';
import { jsonError } from '../_lib';

export const runtime = 'nodejs'; export const dynamic = 'force-dynamic';

/** GET /api/platform/me — current user + active subscription (with plan) + domains + orders + usage counts. */
export async function GET(req: NextRequest) {
  const gate = await requireAuth(req); if ('error' in gate && gate.error) return gate.error;
  const admin = adminClient();
  const caller = gate.caller!;
  if (!admin) {
    return NextResponse.json({
      user: { id: caller.userId, email: caller.email, role: gate.role }, subscription: null,
      domains: [], orders: [], usage: { products: 0, seats: 1, storage_mb: 0, orders_this_month: 0 }, demo: true,
    });
  }
  const [profile, subRes, domRes, ordRes, prodRes, storeOrdersRes] = await Promise.all([
    admin.from('users').select('*').eq('id', caller.userId).maybeSingle(),
    admin.from('subscriptions').select('*, plan:plans(*)').eq('user_id', caller.userId)
      .in('status', ['active', 'trialing', 'past_due']).order('created_at', { ascending: false }).limit(1).maybeSingle(),
    admin.from('domains').select('*').eq('user_id', caller.userId).order('created_at'),
    admin.from('subscription_orders').select('*').eq('user_id', caller.userId).order('created_at', { ascending: false }).limit(50),
    admin.from('products').select('id', { count: 'exact', head: true }).eq('user_id', caller.userId),
    admin.from('orders').select('id', { count: 'exact', head: true }).eq('user_id', caller.userId),
  ]);
  // products table may key ownership differently in older schemas — count failure is non-fatal.
  const monthStart = new Date(); monthStart.setDate(1); monthStart.setHours(0, 0, 0, 0);
  let ordersMonth = 0;
  try {
    const { count } = await admin.from('orders').select('id', { count: 'exact', head: true })
      .eq('user_id', caller.userId).gte('created_at', monthStart.toISOString());
    ordersMonth = count || 0;
  } catch { /* ignore */ }
  const p = profile.data || {};
  return NextResponse.json({
    user: { id: caller.userId, email: caller.email, name: p.name, role: p.role || gate.role, status: p.status || 'active' },
    subscription: subRes.data || null,
    domains: domRes.data || [],
    orders: ordRes.data || [],
    usage: {
      products: prodRes.count || 0,
      seats: 1,
      storage_mb: 0,
      orders_this_month: ordersMonth || storeOrdersRes.count || 0,
    },
  });
}
export { jsonError };
