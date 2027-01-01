import { NextResponse, type NextRequest } from 'next/server';
import { requireAuth } from '@/lib/platform/supabase-server';
import { jsonError, needAdmin } from '../_lib';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface OrderRow {
  id: string;
  user_id: string | null;
  total_price: number;
  status: string;
  created_at: string;
  shipping_address: Record<string, unknown> | null;
  users?: { name?: string; email?: string } | null;
}

/** GET /api/platform/customers — customers derived from real store orders. */
export async function GET(req: NextRequest) {
  const gate = await requireAuth(req);
  if ('error' in gate && gate.error) return gate.error;
  const a = needAdmin(req, gate.caller);
  if ('error' in a) return a.error;

  const { data, error } = await a.admin
    .from('orders')
    .select('id,user_id,total_price,status,created_at,shipping_address,users:user_id(name,email)')
    .order('created_at', { ascending: false })
    .limit(1000);
  if (error) return jsonError(error.message, 500);

  const map = new Map<string, {
    _id: string; name: string; email: string; phone?: string; createdAt: string;
    lastOrderAt: string; orderCount: number; totalSpent: number;
    status: 'active' | 'inactive'; addresses: Array<Record<string, unknown>>;
  }>();

  for (const raw of (data || []) as unknown as OrderRow[]) {
    const addr = (raw.shipping_address || {}) as Record<string, unknown>;
    const key = raw.user_id || String(addr.email || addr.phone || raw.id);
    const date = raw.created_at;
    const existing = map.get(key);
    const spent = raw.status === 'cancelled' ? 0 : Number(raw.total_price || 0);
    if (existing) {
      existing.orderCount += 1;
      existing.totalSpent += spent;
      if (new Date(date) > new Date(existing.lastOrderAt)) existing.lastOrderAt = date;
      if (existing.addresses.length < 5 && addr.address) {
        existing.addresses.push({ _id: raw.id, ...addr });
      }
      if (!existing.phone && addr.phone) existing.phone = String(addr.phone);
    } else {
      map.set(key, {
        _id: key,
        name: String(raw.users?.name || addr.fullName || 'Guest customer'),
        email: String(raw.users?.email || addr.email || ''),
        phone: addr.phone ? String(addr.phone) : undefined,
        createdAt: date,
        lastOrderAt: date,
        orderCount: 1,
        totalSpent: spent,
        status: Date.now() - new Date(date).getTime() < 90 * 86400000 ? 'active' : 'inactive',
        addresses: addr.address ? [{ _id: raw.id, ...addr }] : [],
      });
    }
  }

  const customers = Array.from(map.values())
    .map((c) => ({ ...c, addresses: c.addresses.map((x, i) => ({ ...x, _id: `${c._id}-${i}` })) }));

  return NextResponse.json({ customers, total: customers.length });
}
