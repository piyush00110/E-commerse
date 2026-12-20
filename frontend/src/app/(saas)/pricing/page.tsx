'use client';
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { fetchPlans, fetchSettings } from '@/lib/platform/data';
import { billingLabel, formatMoney } from '@/lib/platform/constants';
import { Skeletons } from '@/components/platform/ui';
import type { Plan } from '@/lib/platform/types';
import { Button } from '@/components/ui/shadcn-button';

export default function PricingPage() {
  const [plans, setPlans] = useState<Plan[]>([]); const [demo, setDemo] = useState(false);
  const [settings, setSettings] = useState<any>(null);
  useEffect(() => { fetchPlans().then((r) => { setPlans(r.plans); setDemo(r.demo); }); fetchSettings().then(setSettings); }, []);
  return (
    <main style={{ maxWidth: 1120, margin: '0 auto', padding: '48px 20px 80px' }}>
      <div style={{ textAlign: 'center', marginBottom: 36 }}>
        <h1 style={{ fontSize: 38, marginBottom: 8 }}>{settings?.hero_title || 'Launch your store in minutes'}</h1>
        <p style={{ color: 'var(--text-secondary)', fontSize: 17 }}>{settings?.hero_subtitle || 'Pick a plan, claim your subdomain, and start selling.'}</p>
        {settings?.announcement_banner && <div className="pf-badge pf-badge-warn" style={{ marginTop: 8 }}>{settings.announcement_banner}</div>}
        {demo && <div style={{ marginTop: 10 }}><span className="pf-badge pf-badge-warn">Demo catalogue — run the migration to load live plans from the DB</span></div>}
      </div>
      {!plans.length ? <Skeletons /> : <div className="pf-grid pf-grid-3">
        {plans.map((p) => (
          <div key={p.id} className="pf-card" style={{ display: 'grid', gap: 10, alignContent: 'start', position: 'relative' }}>
            {p.badge && <span className="pf-badge pf-badge-ok" style={{ position: 'absolute', top: 14, right: 14 }}>{p.badge}</span>}
            <h2 style={{ margin: '4px 0 0' }}>{p.name}</h2>
            <div style={{ fontSize: 30, fontWeight: 800 }}>{formatMoney(p.price, p.currency)}<span style={{ fontSize: 14, color: 'var(--text-secondary)' }}>{billingLabel(p.billing_cycle, p.custom_duration_days)}</span></div>
            {p.compare_at_price && <span style={{ textDecoration: 'line-through', color: 'var(--text-secondary)' }}>{formatMoney(p.compare_at_price, p.currency)}</span>}
            <p style={{ color: 'var(--text-secondary)', margin: 0 }}>{p.description}</p>
            <ul style={{ fontSize: 14, margin: '6px 0', paddingLeft: 18 }}>
              <li>{p.limits_json.max_products < 0 ? 'Unlimited products' : `Up to ${p.limits_json.max_products} products`}</li>
              <li>{p.limits_json.max_seats} team seats · {Math.round(p.limits_json.storage_mb / 1024)} GB storage</li>
              {p.features_json.custom_domain && <li>Custom domain + SSL</li>}
              {p.features_json.white_label && <li>White-label branding</li>}
              {p.features_json.analytics && <li>Advanced analytics</li>}
              {p.features_json.priority_support && <li>Priority support</li>}
            </ul>
            <Button asChild className="w-full"><Link href={`/subscribe?plan=${encodeURIComponent(p.id)}`}>Get {p.name}</Link></Button>
          </div>
        ))}
      </div>}
      <p style={{ textAlign: 'center', marginTop: 28, color: 'var(--text-secondary)' }}>Want a tailored mix? <Link href="/builder">Build a custom plan →</Link> · Already have an account? <Link href="/login?redirect=/dashboard">Sign in</Link></p>
    </main>
  );
}
