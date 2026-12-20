'use client';
import React, { useEffect, useState } from 'react';
import { useToast } from '@/context/ToastContext';
import { fetchAddons, fetchPlans } from '@/lib/platform/data';
import { PlanBuilder } from '@/components/platform/PlanBuilder';
import { CheckoutPanel } from '@/components/platform/CheckoutPanel';
import { Skeletons } from '@/components/platform/ui';
import type { AddonModule, CustomConfig, Plan } from '@/lib/platform/types';

export default function BuilderPage() {
  const { showToast } = useToast();
  const [plans, setPlans] = useState<Plan[]>([]); const [addons, setAddons] = useState<AddonModule[]>([]);
  const [config, setConfig] = useState<CustomConfig>({ addons: {} }); const [plan, setPlan] = useState<Plan | null>(null);
  useEffect(() => { Promise.all([fetchPlans(), fetchAddons()]).then(([p, a]) => { setPlans(p.plans); setAddons(a); }).catch((e) => showToast(e.message, 'error')); }, []); // eslint-disable-line
  if (!plans.length) return <Skeletons />;
  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <p style={{ color: 'var(--text-secondary)' }}>Pick a preset base (or none) and tune seats, storage and modules. Price updates live; the server re-prices at checkout.</p>
      <PlanBuilder plans={plans} addons={addons} onChange={(c, p) => { setConfig(c); setPlan(p); }} />
      <CheckoutPanel plan={plan} customConfig={config} addons={addons} />
    </div>
  );
}
