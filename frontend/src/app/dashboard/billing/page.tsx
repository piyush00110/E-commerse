'use client';
import React, { useEffect, useState } from 'react';
import { useToast } from '@/context/ToastContext';
import { fetchMe, type MePayload } from '@/lib/platform/data';
import { Skeletons, StatusBadge } from '@/components/platform/ui';
import { downloadInvoice } from '@/lib/platform/invoice';
import { formatMoney } from '@/lib/platform/constants';

export default function BillingPage() {
  const { showToast } = useToast();
  const [me, setMe] = useState<MePayload | null>(null);
  useEffect(() => { fetchMe().then(setMe).catch((e) => showToast(e.message, 'error')); }, []); // eslint-disable-line
  if (!me) return <Skeletons />;
  return (
    <div className="pf-card">
      <h3 style={{ marginTop: 0 }}>Payment history &amp; invoices</h3>
      {me.orders.length === 0 ? <p style={{ color: 'var(--text-secondary)' }}>No SaaS payments yet. <a href="/pricing">Browse plans</a>.</p> : (
        <div style={{ overflowX: 'auto' }}><table className="pf-table"><thead><tr><th>Date</th><th>Plan</th><th>Amount</th><th>Provider</th><th>Status</th><th>Invoice</th></tr></thead>
          <tbody>{me.orders.map((o) => (
            <tr key={o.id}><td>{o.created_at ? new Date(o.created_at).toLocaleDateString() : '—'}</td><td>{o.plan_id?.slice(0, 8) || 'Custom'}</td><td>{formatMoney(o.amount, o.currency)}</td><td>{o.payment_provider}</td><td><StatusBadge status={o.status} /></td>
              <td><button className="pf-btn" onClick={() => downloadInvoice(o, me.user.email).catch(() => showToast('Invoice failed', 'error'))}>PDF ↓</button></td></tr>
          ))}</tbody></table></div>
      )}
    </div>
  );
}
