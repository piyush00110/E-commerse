'use client';
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useToast } from '@/context/ToastContext';
import { platformJson } from '@/lib/platform/data';
import { Skeletons, StatusBadge } from '@/components/platform/ui';
import { formatMoney } from '@/lib/platform/constants';

export default function AdminHome() {
  const { showToast } = useToast();
  const [data, setData] = useState<any>(null);
  useEffect(() => { platformJson<any>('/api/platform/admin?q=overview').then((r) => setData(r.overview)).catch((e) => showToast(e.message, 'error')); }, []); // eslint-disable-line
  if (!data) return <Skeletons />;
  const max = Math.max(1, ...data.revenue_by_month.map((m: any) => m.revenue));
  const cards = [
    ['Total revenue', formatMoney(data.total_revenue, data.currency)],
    ['Active subscriptions', data.active_subscriptions],
    ['Total signups', data.signups],
    ['Paid orders', data.paid_orders],
    ['Churn (30d)', `${data.churn_rate}% (${data.churned_30d})`],
    ['Pending domain verifications', data.pending_domain_verifications],
  ];
  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <div className="pf-grid pf-grid-3">
        {cards.map(([label, value]) => <div key={label} className="pf-card"><div className="pf-label">{label}</div><div style={{ fontSize: 24, fontWeight: 800 }}>{value}</div></div>)}
      </div>
      <div className="pf-grid pf-grid-2">
        <div className="pf-card"><h3 style={{ marginTop: 0 }}>Revenue — last 6 months</h3>
          {data.revenue_by_month.map((m: any) => (
            <div key={m.label} style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}><span style={{ width: 40 }}>{m.label}</span><div className="pf-meter" style={{ flex: 1 }}><div style={{ width: `${Math.round((m.revenue / max) * 100)}%` }} /></div><span>{formatMoney(m.revenue, data.currency)}</span></div>
          ))}
        </div>
        <div className="pf-card"><h3 style={{ marginTop: 0 }}>Recent orders</h3>
          {data.recent_orders?.length ? data.recent_orders.map((o: any) => <div key={o.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0' }}><span>{formatMoney(o.amount, o.currency)}</span><StatusBadge status={o.status} /></div>) : <span style={{ color: 'var(--text-secondary)' }}>No subscription orders yet.</span>}
          <div style={{ marginTop: 12, display: 'flex', gap: 8 }}><Link className="pf-btn" href="/admin/orders">All orders &amp; audit</Link><Link className="pf-btn" href="/admin/domains">Review domains</Link></div>
        </div>
      </div>
    </div>
  );
}
