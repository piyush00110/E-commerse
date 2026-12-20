'use client';
import React, { useMemo, useState } from 'react';
import type { AddonModule, CustomConfig, Plan } from '@/lib/platform/types';
import { calculatePrice } from '@/lib/platform/pricing';
import { billingLabel, formatMoney } from '@/lib/platform/constants';

/** Reusable custom-plan builder: preset base plan + sliders/toggles with live pricing. */
export function PlanBuilder({ plans, addons, currencyHint, onChange }: {
  plans: Plan[]; addons: AddonModule[]; currencyHint?: string;
  onChange?: (config: CustomConfig, plan: Plan | null) => void;
}) {
  const [baseId, setBaseId] = useState<string>(plans[0]?.id || '');
  const [qtys, setQtys] = useState<Record<string, number>>({});
  const [seats, setSeats] = useState(1); const [storageGb, setStorageGb] = useState(1); const [products, setProducts] = useState(50);
  const plan = plans.find((p) => p.id === baseId) || null;

  const config: CustomConfig = useMemo(() => {
    const a: Record<string, number> = { ...qtys };
    if (plan && seats > (plan.limits_json.max_seats || 0)) a.extra_seats = Math.max(a.extra_seats || 0, seats - (plan.limits_json.max_seats || 0));
    if (storageGb * 1024 > (plan?.limits_json.storage_mb || 0)) a.extra_storage = Math.max(a.extra_storage || 0, Math.ceil((storageGb * 1024 - (plan?.limits_json.storage_mb || 0)) / 10240));
    return { base_plan_id: baseId || null, addons: a, seats, storage_mb: storageGb * 1024, max_products: products };
  }, [qtys, baseId, seats, storageGb, products, plan]);

  const breakdown = useMemo(() => calculatePrice(plan, config, addons), [plan, config, addons]);
  React.useEffect(() => { onChange?.(config, plan); }, [config, plan]); // eslint-disable-line

  return (
    <div className="pf-grid pf-grid-2">
      <div className="pf-card" style={{ display: 'grid', gap: 18 }}>
        <div><label className="pf-label">Base plan</label>
          <select className="pf-select" value={baseId} onChange={(e) => setBaseId(e.target.value)}>
            <option value="">No base plan (add-ons only)</option>
            {plans.map((p) => <option key={p.id} value={p.id}>{p.name} — {formatMoney(p.price, p.currency)}{billingLabel(p.billing_cycle, p.custom_duration_days)}</option>)}
          </select>
        </div>
        <div><label className="pf-label">Team seats: {seats}</label><input type="range" className="pf-range" min={1} max={50} value={seats} onChange={(e) => setSeats(+e.target.value)} /></div>
        <div><label className="pf-label">Storage: {storageGb} GB</label><input type="range" className="pf-range" min={1} max={200} value={storageGb} onChange={(e) => setStorageGb(+e.target.value)} /></div>
        <div><label className="pf-label">Product slots: {products}</label><input type="range" className="pf-range" min={10} max={5000} step={10} value={products} onChange={(e) => setProducts(+e.target.value)} /></div>
        <div style={{ display: 'grid', gap: 10 }}>
          <span className="pf-label" style={{ margin: 0 }}>Modules &amp; add-ons</span>
          {addons.map((a) => {
            const on = (qtys[a.key] || 0) > 0;
            return (
              <div key={a.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                <div><strong style={{ fontSize: 14 }}>{a.name}</strong><div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{a.description} · {a.price_per_unit ? formatMoney(a.price_per_unit, a.currency) : 'Free'} / unit</div></div>
                {a.unit_type === 'flat' ? (
                  <button type="button" className="pf-toggle" data-on={on} aria-label={a.name} onClick={() => setQtys((q) => ({ ...q, [a.key]: on ? 0 : 1 }))} />
                ) : (
                  <input type="number" min={0} className="pf-input" style={{ width: 84 }} value={qtys[a.key] || 0} onChange={(e) => setQtys((q) => ({ ...q, [a.key]: Math.max(0, +e.target.value || 0) }))} aria-label={a.name} />
                )}
              </div>
            );
          })}
        </div>
      </div>
      <div className="pf-card" style={{ height: 'fit-content' }}>
        <h3 style={{ marginTop: 0 }}>Live price{currencyHint ? ` (${currencyHint})` : ''}</h3>
        <div style={{ display: 'grid', gap: 8, fontSize: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>{plan ? `${plan.name} base` : 'Base'}</span><strong>{formatMoney(breakdown.base, breakdown.currency)}</strong></div>
          {breakdown.addons.map((l) => <div key={l.key} style={{ display: 'flex', justifyContent: 'space-between' }}><span>{l.name} × {l.qty}</span><span>{formatMoney(l.total, breakdown.currency)}</span></div>)}
          <hr style={{ borderColor: 'var(--border)', width: '100%' }} />
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 17 }}><span>Total</span><strong>{formatMoney(breakdown.total, breakdown.currency)}</strong></div>
          <span style={{ color: 'var(--text-secondary)', fontSize: 12 }}>Recalculated server-side at checkout — this preview never sets the charge.</span>
        </div>
      </div>
    </div>
  );
}
