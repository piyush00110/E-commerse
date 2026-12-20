'use client';
import React, { useCallback, useEffect, useState } from 'react';
import { useToast } from '@/context/ToastContext';
import { platformJson } from '@/lib/platform/data';
import { Skeletons, StatusBadge } from '@/components/platform/ui';
import { formatMoney } from '@/lib/platform/constants';

export default function AdminOrdersPage() {
  const { showToast } = useToast();
  const [orders, setOrders] = useState<any[]>([]); const [audit, setAudit] = useState<any[]>([]); const [loading, setLoading] = useState(true);
  const load = useCallback(async () => {
    try { const [o, a] = await Promise.all([platformJson<any>('/api/platform/admin?q=orders'), platformJson<any>('/api/platform/admin?q=audit')]); setOrders(o.orders || []); setAudit(a.audit || []); }
    catch (e) { showToast(e instanceof Error ? e.message : 'Failed', 'error'); } finally { setLoading(false); }
  }, []); // eslint-disable-line
  useEffect(() => { load(); }, [load]);
  if (loading) return <Skeletons />;
  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <div className="pf-card" style={{ overflowX: 'auto' }}><h3 style={{ marginTop: 0 }}>Subscription orders</h3>
        {orders.length === 0 ? <p style={{ color: 'var(--text-secondary)' }}>No orders yet.</p> : <table className="pf-table"><thead><tr><th>Date</th><th>Customer</th><th>Plan</th><th>Amount</th><th>Provider / Payment ID</th><th>Coupon</th><th>Status</th></tr></thead><tbody>
          {orders.map((o: any) => <tr key={o.id}><td>{o.created_at ? new Date(o.created_at).toLocaleDateString() : '—'}</td><td>{o.user?.email || o.user_id}</td><td>{o.plan?.name || 'Custom'}</td><td>{formatMoney(o.amount, o.currency)}</td><td>{o.payment_provider}<div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{o.payment_id || o.provider_order_id || ''}</div></td><td>{o.coupon_code ? `${o.coupon_code} (−${formatMoney(o.discount_amount || 0, o.currency)})` : '—'}</td><td><StatusBadge status={o.status} /></td></tr>)}
        </tbody></table>}
      </div>
      <div className="pf-card" style={{ overflowX: 'auto' }}><h3 style={{ marginTop: 0 }}>Audit logs</h3>
        {audit.length === 0 ? <p style={{ color: 'var(--text-secondary)' }}>No audit events yet — admin actions, payments and domain changes will appear here.</p> : <table className="pf-table"><thead><tr><th>When</th><th>Actor</th><th>Action</th><th>Target</th></tr></thead><tbody>
          {audit.map((a: any) => <tr key={a.id}><td>{a.created_at ? new Date(a.created_at).toLocaleString() : '—'}</td><td>{a.actor?.email || a.actor_id || 'system'}</td><td><code>{a.action}</code></td><td>{a.target || '—'}</td></tr>)}
        </tbody></table>}
      </div>
    </div>
  );
}
