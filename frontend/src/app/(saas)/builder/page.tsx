'use client';
import React, { useEffect, useState } from 'react';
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
    <main style={{ maxWidth: 1120, margin: '0 auto', padding: '40px 20px 80px', display: 'grid', gap: 16 }}>
      <div><h1 style={{ marginBottom: 6 }}>Build your custom plan</h1><p style={{ color: 'var(--text-secondary)' }}>Exact seats, storage and modules — priced live, charged server-side.</p></div>
      <PlanBuilder plans={plans} addons={addons} onChange={(c, p) => { setConfig(c); setPlan(p); }} />
      <CheckoutPanel plan={plan} customConfig={config} addons={addons} />
    </main>
  );
}
