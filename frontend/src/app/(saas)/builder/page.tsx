'use client';
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { fetchAddons, fetchPlans } from '@/lib/platform/data';
import { PlanBuilder } from '@/components/platform/PlanBuilder';
import { CheckoutPanel } from '@/components/platform/CheckoutPanel';
import { Skeletons } from '@/components/platform/ui';
import type { AddonModule, CustomConfig, Plan } from '@/lib/platform/types';

export default function PublicBuilderPage() {
  const [plans, setPlans] = useState<Plan[]>([]); const [addons, setAddons] = useState<AddonModule[]>([]);
  const [config, setConfig] = useState<CustomConfig>({ addons: {} }); const [plan, setPlan] = useState<Plan | null>(null);
  useEffect(() => { Promise.all([fetchPlans(), fetchAddons()]).then(([p, a]) => { setPlans(p.plans); setAddons(a); }); }, []);
  if (!plans.length) return <main style={{ maxWidth: 1120, margin: '0 auto', padding: 24 }}><Skeletons /></main>;
  return (
    <main style={{ maxWidth: 1180, margin: '0 auto', padding: '0 22px 80px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', padding: '18px 0', borderBottom: '1px solid var(--border)', marginBottom: 28 }}>
        <Link href="/pricing" style={{ fontSize: 12, fontWeight: 700, letterSpacing: '0.14em', textTransform: 'uppercase', textDecoration: 'none', color: 'var(--text-secondary)' }}>← All plans</Link>
        <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.16em', textTransform: 'uppercase', color: 'var(--text-secondary)' }}>Custom plan builder · Live pricing</span>
      </div>
      <div style={{ marginBottom: 24 }}>
        <span className="pf-hero-eyebrow">Built around your business</span>
        <h1 style={{ margin: '10px 0 8px', fontSize: 'clamp(1.8rem, 3.6vw, 2.6rem)', letterSpacing: '0.03em', textTransform: 'uppercase' }}>Build your custom plan</h1>
        <p style={{ color: 'var(--text-secondary)', margin: 0, maxWidth: 620 }}>Choose a base plan (or none), then dial in exact seats, storage, product slots and modules. The price updates live and is re-verified server-side at checkout.</p>
      </div>
      <div style={{ display: 'grid', gap: 18 }}>
        <PlanBuilder plans={plans} addons={addons} onChange={(c, p) => { setConfig(c); setPlan(p); }} />
        <CheckoutPanel plan={plan} customConfig={config} addons={addons} />
      </div>
    </main>
  );
}
