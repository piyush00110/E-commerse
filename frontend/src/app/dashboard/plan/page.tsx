'use client';
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useToast } from '@/context/ToastContext';
import { fetchMe, fetchPlans, platformJson, type MePayload } from '@/lib/platform/data';
import { ConfirmModal, Skeletons, StatusBadge } from '@/components/platform/ui';
import { CheckoutPanel } from '@/components/platform/CheckoutPanel';
import { fetchAddons } from '@/lib/platform/data';
import { formatMoney } from '@/lib/platform/constants';
import type { AddonModule, Plan } from '@/lib/platform/types';

export default function PlanPage() {
  const { showToast } = useToast();
  const [me, setMe] = useState<MePayload | null>(null);
  const [plans, setPlans] = useState<Plan[]>([]); const [addons, setAddons] = useState<AddonModule[]>([]);
  const [pendingPlan, setPendingPlan] = useState<Plan | null>(null); const [confirm, setConfirm] = useState<'cancel' | 'immediate' | null>(null);
  useEffect(() => { Promise.all([fetchMe(), fetchPlans(), fetchAddons()]).then(([m, p, a]) => { setMe(m); setPlans(p.plans); setAddons(a); }).catch((e) => showToast(e.message, 'error')); }, []); // eslint-disable-line
  if (!me) return <Skeletons />;
  const current: any = me.subscription?.plan;
  const act = async (action: string) => {
    try { await platformJson('/api/platform/subscription', { method: 'POST', body: JSON.stringify({ action, plan_id: pendingPlan?.id }) }); showToast('Subscription updated', 'success'); setMe(await fetchMe()); }
    catch (e) { showToast(e instanceof Error ? e.message : 'Failed', 'error'); }
    setConfirm(null);
  };
  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <div className="pf-card">
        <h3 style={{ marginTop: 0 }}>Current subscription</h3>
        {current ? <><div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}><strong style={{ fontSize: 20 }}>{current.name}</strong><StatusBadge status={me.subscription?.status} />{me.subscription?.cancel_at_period_end && <span className="pf-badge pf-badge-warn">Cancels {me.subscription.current_period_end ? new Date(me.subscription.current_period_end).toLocaleDateString() : ''}</span>}</div>
          <p style={{ color: 'var(--text-secondary)' }}>Period: {me.subscription?.current_period_start ? new Date(me.subscription.current_period_start).toLocaleDateString() : '—'} → {me.subscription?.current_period_end ? new Date(me.subscription.current_period_end).toLocaleDateString() : '—'} · {formatMoney(current.price, current.currency)}</p>
          <ul>{Object.entries(current.features_json || {}).map(([k, v]) => <li key={k}>{k}: {String(v)}</li>)}</ul></>
        : <p style={{ color: 'var(--text-secondary)' }}>No active plan. Pick one below or <Link href="/dashboard/builder">build a custom plan</Link>.</p>}
        {me.subscription && <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {me.subscription.cancel_at_period_end ? <button className="pf-btn pf-btn-primary" onClick={() => act('reactivate')}>Reactivate</button> : <><button className="pf-btn" onClick={() => setConfirm('cancel')}>Cancel at period end</button><button className="pf-btn pf-btn-danger" onClick={() => setConfirm('immediate')}>Cancel immediately</button></>}
        </div>}
      </div>
      <div className="pf-grid pf-grid-3">
        {plans.map((p) => {
          const isCurrent = current?.id === p.id;
          const isUpgrade = current ? p.price > current.price : true;
          return <div key={p.id} className="pf-card" style={{ display: 'grid', gap: 8, height: 'fit-content' }}>
            <strong>{p.name}</strong><span>{formatMoney(p.price, p.currency)}{p.billing_cycle === 'monthly' ? '/mo' : p.billing_cycle === 'yearly' ? '/yr' : ''}</span>
            <span style={{ color: 'var(--text-secondary)', fontSize: 13 }}>{p.limits_json.max_products < 0 ? 'Unlimited products' : `${p.limits_json.max_products} products`} · {p.limits_json.storage_mb / 1024} GB</span>
            {isCurrent ? <span className="pf-badge pf-badge-ok">Current plan</span> : <>
              <button className="pf-btn pf-btn-primary" onClick={() => setPendingPlan(p)}>{isUpgrade ? 'Upgrade / switch' : 'Select for downgrade'}</button>
              {!isUpgrade && current && <button className="pf-btn" onClick={async () => { setPendingPlan(p); await act('downgrade_schedule'); }}>Downgrade at renewal</button>}
            </>}
          </div>;
        })}
      </div>
      {pendingPlan && <CheckoutPanel plan={pendingPlan} addons={addons} compact />}
      <ConfirmModal open={!!confirm} title={confirm === 'immediate' ? 'Cancel immediately?' : 'Cancel at period end?'}
        body={confirm === 'immediate' ? 'Access ends now. This cannot be undone except by buying a new plan.' : 'You keep access until the end of the current billing period.'}
        confirmLabel={confirm === 'immediate' ? 'Cancel now' : 'Schedule cancellation'} danger={confirm === 'immediate'}
        onCancel={() => setConfirm(null)} onConfirm={() => act(confirm === 'immediate' ? 'cancel_immediate' : 'cancel')} />
    </div>
  );
}
