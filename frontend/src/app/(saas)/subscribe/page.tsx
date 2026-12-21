'use client';
import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { fetchAddons, fetchPlans } from '@/lib/platform/data';
import { CheckoutPanel } from '@/components/platform/CheckoutPanel';
import { Skeletons } from '@/components/platform/ui';
import type { AddonModule, Plan } from '@/lib/platform/types';

function SubscribeInner() {
  const params = useSearchParams();
  const planId = params.get('plan');
  const initialSlug = (params.get('slug') || '').toLowerCase().replace(/[^a-z0-9-]/g, '');
  const [plans, setPlans] = useState<Plan[]>([]); const [addons, setAddons] = useState<AddonModule[]>([]);
  useEffect(() => { Promise.all([fetchPlans(), fetchAddons()]).then(([p, a]) => { setPlans(p.plans); setAddons(a); }); }, []);
  const plan = plans.find((p) => p.id === planId) || plans[0] || null;
  if (!plans.length) return <main style={{ maxWidth: 680, margin: '0 auto', padding: '40px 20px' }}><Skeletons /></main>;
  return (
    <main style={{ maxWidth: 720, margin: '0 auto', padding: '36px 20px 80px', display: 'grid', gap: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', paddingBottom: 14, borderBottom: '1px solid var(--border)' }}>
        <Link href="/pricing" style={{ fontSize: 12, fontWeight: 700, letterSpacing: '0.14em', textTransform: 'uppercase', textDecoration: 'none', color: 'var(--text-secondary)' }}>← All plans</Link>
        <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.16em', textTransform: 'uppercase', color: 'var(--text-secondary)' }}>Secure checkout · Instant activation</span>
      </div>
      <div>
        <span className="pf-hero-eyebrow">Checkout</span>
        <h1 style={{ margin: '10px 0 6px', fontSize: 'clamp(1.7rem, 3.4vw, 2.4rem)', letterSpacing: '0.03em', textTransform: 'uppercase' }}>Choose your plan</h1>
        <p style={{ color: 'var(--text-secondary)', marginTop: 0 }}>Pick a plan, claim your store address, apply a coupon and pay securely. Your store activates instantly on payment.</p>
      </div>
      <label style={{ display: 'grid', gap: 6 }}><span className="pf-label">Plan</span>
        <select className="pf-select" value={plan?.id || ''} onChange={(e) => { const p = new URLSearchParams(); p.set('plan', e.target.value); if (initialSlug) p.set('slug', initialSlug); window.location.href = `/subscribe?${p.toString()}`; }}>
          {plans.map((p) => <option key={p.id} value={p.id}>{p.name} — {p.price} {p.currency}</option>)}
        </select></label>
      {plan && <CheckoutPanel plan={plan} addons={addons} initialSlug={initialSlug || undefined} />}
      <p style={{ textAlign: 'center', color: 'var(--text-secondary)', fontSize: 13.5 }}>Want a different mix? <Link href="/builder" style={{ fontWeight: 700 }}>Build a custom plan →</Link></p>
    </main>
  );
}
export default function SubscribePage() { return <Suspense fallback={<Skeletons />}><SubscribeInner /></Suspense>; }
