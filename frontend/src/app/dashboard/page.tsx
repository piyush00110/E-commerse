'use client';
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useToast } from '@/context/ToastContext';
import { fetchMe, type MePayload } from '@/lib/platform/data';
import { Meter, Skeletons, StatusBadge } from '@/components/platform/ui';
import { formatMoney } from '@/lib/platform/constants';
import { useRootHost } from '@/lib/platform/useRootHost';

export default function DashboardHome() {
  const { showToast } = useToast();
  const host = useRootHost();
  const [me, setMe] = useState<MePayload | null>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => { fetchMe().then(setMe).catch((e) => showToast(e.message, 'error')).finally(() => setLoading(false)); }, []); // eslint-disable-line
  if (loading) return <Skeletons />;
  if (!me) return <div className="pf-card">Could not load your account. <Link href="/login?redirect=/dashboard">Sign in</Link> and try again.</div>;

  const plan: any = me.subscription?.plan;
  const limits = plan?.limits_json || { max_products: 0, max_seats: 0, storage_mb: 0, max_orders_per_month: 0 };
  const domain = me.domains.find((d) => d.is_primary) || me.domains[0];
  return (
    <div style={{ display: 'grid', gap: 16 }}>
      {me.demo && <div className="pf-card" style={{ borderColor: 'var(--gold,#f59e0b)' }}>⚙️ <strong>Setup mode:</strong> platform tables/service key not detected yet. Run the migration in <code>supabase/migrations/20261220000000_platform_saas.sql</code> — UI below uses safe defaults.</div>}
      <div className="pf-grid pf-grid-3">
        <div className="pf-card"><div className="pf-label">Active plan</div><div style={{ fontSize: 22, fontWeight: 800 }}>{plan ? plan.name : 'No plan yet'}</div><StatusBadge status={me.subscription?.status} />{plan && <div style={{ marginTop: 6, color: 'var(--text-secondary)' }}>{formatMoney(plan.price, plan.currency)}{plan.billing_cycle === 'monthly' ? '/mo' : plan.billing_cycle === 'yearly' ? '/yr' : ''}</div>}</div>
        <div className="pf-card"><div className="pf-label">Renews / ends</div><strong>{me.subscription?.current_period_end ? new Date(me.subscription.current_period_end).toLocaleDateString() : '—'}</strong><div style={{ color: 'var(--text-secondary)', marginTop: 6 }}>{me.subscription?.cancel_at_period_end ? 'Cancels at period end' : 'Auto-renews'}</div></div>
        <div className="pf-card"><div className="pf-label">Your store</div><strong>{domain?.subdomain_slug ? `${domain.subdomain_slug}.${host}` : 'Not claimed'}</strong><div style={{ marginTop: 6 }}><Link href="/dashboard/domains">Manage domain →</Link></div></div>
      </div>
      <div className="pf-card" style={{ display: 'grid', gap: 14 }}>
        <h3 style={{ margin: 0 }}>Usage vs plan limits</h3>
        <Meter label="Products" used={me.usage.products} limit={limits.max_products} />
        <Meter label="Team seats" used={me.usage.seats} limit={limits.max_seats} />
        <Meter label="Storage (MB)" used={me.usage.storage_mb} limit={limits.storage_mb} />
        <Meter label="Orders this month" used={me.usage.orders_this_month} limit={limits.max_orders_per_month} />
        {!plan && <Link className="pf-btn pf-btn-primary" href="/pricing">Choose a plan to unlock your store</Link>}
      </div>
      <div className="pf-grid pf-grid-2">
        <div className="pf-card"><h3 style={{ marginTop: 0 }}>Quick actions</h3><div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}><Link className="pf-btn pf-btn-primary" href="/dashboard/websites">My 2 websites</Link><Link className="pf-btn" href="/dashboard/store">Customise websites</Link><Link className="pf-btn" href="/dashboard/builder">Customize plan</Link><Link className="pf-btn" href="/dashboard/plan">Upgrade / downgrade</Link></div></div>
        <div className="pf-card"><h3 style={{ marginTop: 0 }}>Recent payments</h3>{me.orders.length ? me.orders.slice(0, 3).map((o) => <div key={o.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0' }}><span>{formatMoney(o.amount, o.currency)}</span><StatusBadge status={o.status} /></div>) : <span style={{ color: 'var(--text-secondary)' }}>No payments yet.</span>}</div>
      </div>
    </div>
  );
}
