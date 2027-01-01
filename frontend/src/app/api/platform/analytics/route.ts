import { NextResponse, type NextRequest } from 'next/server';
import { requireAuth } from '@/lib/platform/supabase-server';
import { jsonError, needAdmin } from '../_lib';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const RANGE_DAYS: Record<string, number> = { '7d': 7, '30d': 30, '90d': 90, '1y': 365 };

function pctChange(current: number, previous: number): number {
  if (!previous) return current > 0 ? 100 : 0;
  return Math.round(((current - previous) / previous) * 1000) / 10;
}

/** GET /api/platform/analytics?range=7d|30d|90d|1y — real order-derived analytics. */
export async function GET(req: NextRequest) {
  const gate = await requireAuth(req);
  if ('error' in gate && gate.error) return gate.error;
  const a = needAdmin(req, gate.caller);
  if ('error' in a) return a.error;

  const rangeKey = req.nextUrl.searchParams.get('range') || '30d';
  const days = RANGE_DAYS[rangeKey] || 30;
  const now = new Date();
  const start = new Date(now.getTime() - days * 86400000);
  const prevStart = new Date(start.getTime() - days * 86400000);

  const [ordersRes, itemsRes, productsRes] = await Promise.all([
    a.admin.from('orders').select('id,user_id,total_price,status,created_at').gte('created_at', prevStart.toISOString()).order('created_at', { ascending: true }).limit(5000),
    a.admin.from('order_items').select('order_id,product_id,name,price,quantity,orders!inner(created_at,status)').gte('orders.created_at', start.toISOString()).limit(5000),
    a.admin.from('products').select('id,categories(name)').limit(2000),
  ]);
  if (ordersRes.error) return jsonError(ordersRes.error.message, 500);

  type O = { id: string; user_id: string | null; total_price: number; status: string; created_at: string };
  const allOrders = (ordersRes.data || []) as O[];
  const current = allOrders.filter((o) => new Date(o.created_at) >= start);
  const previous = allOrders.filter((o) => new Date(o.created_at) < start);
  const paid = (o: O) => o.status !== 'cancelled';
  const sum = (list: O[]) => list.filter(paid).reduce((s, o) => s + Number(o.total_price || 0), 0);

  // Daily/monthly buckets
  const buckets = new Map<string, { date: string; revenue: number; orders: number }>();
  const useMonths = days > 90;
  for (let i = 0; i < (useMonths ? 12 : days); i++) {
    const d = new Date(now);
    if (useMonths) d.setMonth(d.getMonth() - (11 - i));
    else d.setDate(d.getDate() - (days - 1 - i));
    const label = d.toLocaleDateString('en-US', useMonths ? { month: 'short', year: '2-digit' } : { month: 'short', day: 'numeric' });
    buckets.set(label, { date: label, revenue: 0, orders: 0 });
  }
  for (const o of current) {
    const d = new Date(o.created_at);
    const label = d.toLocaleDateString('en-US', useMonths ? { month: 'short', year: '2-digit' } : { month: 'short', day: 'numeric' });
    const b = buckets.get(label);
    if (b) {
      b.orders += 1;
      if (paid(o)) b.revenue += Number(o.total_price || 0);
    }
  }

  // Top products + categories
  const catByProduct = new Map<string, string>();
  for (const p of (productsRes.data || []) as Array<{ id: string; categories?: { name?: string } | null }>) {
    catByProduct.set(p.id, p.categories?.name || 'Uncategorised');
  }
  const prodMap = new Map<string, { name: string; revenue: number; quantity: number; orders: Set<string> }>();
  const catMap = new Map<string, { name: string; revenue: number; orders: Set<string> }>();
  for (const it of (itemsRes.data || []) as Array<{ order_id: string; product_id: string | null; name: string; price: number; quantity: number }>) {
    const revenue = Number(it.price || 0) * Number(it.quantity || 0);
    const pr = prodMap.get(it.name) || { name: it.name, revenue: 0, quantity: 0, orders: new Set<string>() };
    pr.revenue += revenue; pr.quantity += Number(it.quantity || 0); pr.orders.add(it.order_id);
    prodMap.set(it.name, pr);
    const catName = (it.product_id && catByProduct.get(it.product_id)) || 'Uncategorised';
    const cr = catMap.get(catName) || { name: catName, revenue: 0, orders: new Set<string>() };
    cr.revenue += revenue; cr.orders.add(it.order_id);
    catMap.set(catName, cr);
  }

  // Order status distribution
  const statusMap = new Map<string, { status: string; count: number; revenue: number }>();
  for (const o of current) {
    const row = statusMap.get(o.status) || { status: o.status, count: 0, revenue: 0 };
    row.count += 1; row.revenue += Number(o.total_price || 0);
    statusMap.set(o.status, row);
  }

  const curRevenue = sum(current);
  const prevRevenue = sum(previous);
  const curCustomers = new Set(current.map((o) => o.user_id).filter(Boolean)).size;
  const prevCustomers = new Set(previous.map((o) => o.user_id).filter(Boolean)).size;
  const curAov = current.length ? curRevenue / current.length : 0;
  const prevAov = previous.length ? prevRevenue / previous.length : 0;

  return NextResponse.json({
    currency: 'INR',
    overview: {
      total_revenue: Math.round(curRevenue * 100) / 100,
      total_orders: current.length,
      total_customers: curCustomers,
      avg_order_value: Math.round(curAov * 100) / 100,
      conversion_rate: curCustomers ? Math.round((current.length / curCustomers) * 10) / 10 : 0,
      revenue_change: pctChange(curRevenue, prevRevenue),
      orders_change: pctChange(current.length, previous.length),
      customers_change: pctChange(curCustomers, prevCustomers),
      aov_change: pctChange(curAov, prevAov),
    },
    revenue_chart: Array.from(buckets.values()),
    top_products: Array.from(prodMap.values())
      .map((p) => ({ name: p.name, revenue: Math.round(p.revenue * 100) / 100, quantity: p.quantity, orders: p.orders.size }))
      .sort((a, b) => b.revenue - a.revenue).slice(0, 10),
    top_categories: Array.from(catMap.values())
      .map((c) => ({ name: c.name, revenue: Math.round(c.revenue * 100) / 100, orders: c.orders.size }))
      .sort((a, b) => b.revenue - a.revenue).slice(0, 8),
    order_status: Array.from(statusMap.values()).sort((a, b) => b.count - a.count),
    recent_orders: [],
  });
}
