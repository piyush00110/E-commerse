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
  const [plans, setPlans] = useState<Plan[]>([]); const [addons, setAddons] = useState<AddonModule[]>([]);
  useEffect(() => { Promise.all([fetchPlans(), fetchAddons()]).then(([p, a]) => { setPlans(p.plans); setAddons(a); }); }, []);
  const plan = plans.find((p) => p.id === planId) || plans[0] || null;
  if (!plans.length) return <Skeletons />;
  return (
    <main style={{ maxWidth: 680, margin: '0 auto', padding: '40px 20px 80px', display: 'grid', gap: 16 }}>
      <div><h1 style={{ marginBottom: 6 }}>Subscribe</h1><p style={{ color: 'var(--text-secondary)' }}>Choose your plan, claim a subdomain, apply a coupon and pay securely. Your store activates instantly on payment.</p></div>
      <label style={{ display: 'grid', gap: 6 }}><span className="pf-label">Plan</span>
        <select className="pf-select" defaultValue={plan?.id} onChange={(e) => { window.location.href = `/subscribe?plan=${encodeURIComponent(e.target.value)}`; }}>
          {plans.map((p) => <option key={p.id} value={p.id}>{p.name} — {p.price} {p.currency}</option>)}
        </select></label>
      {plan && <CheckoutPanel plan={plan} addons={addons} />}
      <p style={{ textAlign: 'center', color: 'var(--text-secondary)' }}><Link href="/builder">Build a custom plan instead →</Link></p>
    </main>
  );
}
export default function SubscribePage() { return <Suspense fallback={<Skeletons />}><SubscribeInner /></Suspense>; }
