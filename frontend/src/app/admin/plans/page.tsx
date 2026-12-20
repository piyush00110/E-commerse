'use client';
import React, { useCallback, useEffect, useState } from 'react';
import { useToast } from '@/context/ToastContext';
import { fetchAllPlans, platformJson } from '@/lib/platform/data';
import { ConfirmModal, Skeletons } from '@/components/platform/ui';
import { formatMoney } from '@/lib/platform/constants';
import type { Plan } from '@/lib/platform/types';

const blankPlan = (): Partial<Plan> => ({ name: '', slug: '', description: '', badge: '', billing_cycle: 'monthly', custom_duration_days: null, price: 999, currency: 'INR', compare_at_price: null, is_active: true, limits_json: { max_products: 50, max_seats: 1, storage_mb: 1024, max_orders_per_month: 100 }, features_json: { custom_domain: false, white_label: false, analytics: false, priority_support: false }, sort_order: 0 });

export default function AdminPlansPage() {
  const { showToast } = useToast();
  const [plans, setPlans] = useState<Plan[]>([]); const [addons, setAddons] = useState<any[]>([]); const [coupons, setCoupons] = useState<any[]>([]);
  const [editing, setEditing] = useState<Partial<Plan> | null>(null); const [busy, setBusy] = useState(false);
  const [removeId, setRemoveId] = useState<string | null>(null);
  const [addonForm, setAddonForm] = useState({ key: '', name: '', description: '', price_per_unit: 0, unit_type: 'flat', currency: 'INR' });
  const [couponForm, setCouponForm] = useState({ code: '', description: '', discount_type: 'percentage', discount_value: 10, currency: 'INR' });
  const [dragId, setDragId] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [p, a, c] = await Promise.all([
      fetchAllPlans(),
      platformJson<any>('/api/platform/addons').catch(() => ({ addons: [] })),
      platformJson<any>('/api/platform/coupons').catch(() => ({ coupons: [] })),
    ]);
    setPlans(p); setAddons(a.addons || []); setCoupons(c.coupons || []);
  }, []);
  useEffect(() => { load().catch((e) => showToast(e.message, 'error')); }, [load]); // eslint-disable-line

  const savePlan = async () => {
    if (!editing) return; setBusy(true);
    try {
      if (editing.id) await platformJson(`/api/platform/plans/${editing.id}`, { method: 'PATCH', body: JSON.stringify(editing) });
      else await platformJson('/api/platform/plans', { method: 'POST', body: JSON.stringify(editing) });
      showToast('Plan saved', 'success'); setEditing(null); load();
    } catch (e) { showToast(e instanceof Error ? e.message : 'Save failed', 'error'); } finally { setBusy(false); }
  };
  const act = async (id: string, action: string) => { try { await platformJson(`/api/platform/plans/${id}`, { method: 'POST', body: JSON.stringify({ action }) }); showToast('Done', 'success'); load(); } catch (e) { showToast(e instanceof Error ? e.message : 'Failed', 'error'); } };
  const remove = async () => { if (!removeId) return; try { await platformJson(`/api/platform/plans/${removeId}`, { method: 'DELETE' }); showToast('Plan archived', 'success'); load(); } catch (e) { showToast(e instanceof Error ? e.message : 'Failed', 'error'); } setRemoveId(null); };
  const reorder = async (targetId: string) => {
    if (!dragId || dragId === targetId) return;
    const next = [...plans]; const from = next.findIndex((p) => p.id === dragId); const to = next.findIndex((p) => p.id === targetId);
    const [moved] = next.splice(from, 1); next.splice(to, 0, moved); setPlans(next);
    await platformJson(`/api/platform/plans/${targetId}`, { method: 'POST', body: JSON.stringify({ action: 'reorder', order: next.map((p) => p.id) }) }).catch(() => undefined);
  };

  const set = (k: string, v: unknown) => setEditing((e) => (e ? { ...e, [k]: v } : e));
  const setLimit = (k: string, v: number) => setEditing((e) => e ? ({ ...e, limits_json: { ...e.limits_json, [k]: v } } as Plan) : e);
  const setFeature = (k: string, v: boolean) => setEditing((e) => e ? ({ ...e, features_json: { ...e.features_json, [k]: v } } as Plan) : e);

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><span style={{ color: 'var(--text-secondary)', fontSize: 14 }}>Drag rows to reorder. Archive = hidden from pricing, existing subscribers unaffected.</span><button className="pf-btn pf-btn-primary" onClick={() => setEditing(blankPlan())}>+ New plan</button></div>
      <div className="pf-card" style={{ overflowX: 'auto' }}>
        {!plans.length ? <Skeletons rows={2} /> : <table className="pf-table"><thead><tr><th>⊕</th><th>Plan</th><th>Price</th><th>Cycle</th><th>Limits</th><th>Features</th><th>Active</th><th>Actions</th></tr></thead><tbody>
          {plans.map((p) => <tr key={p.id} draggable onDragStart={() => setDragId(p.id)} onDragOver={(e) => e.preventDefault()} onDrop={() => reorder(p.id)}>
            <td style={{ cursor: 'grab' }}>⋮⋮</td><td><strong>{p.name}</strong>{p.badge && <span className="pf-badge pf-badge-ok" style={{ marginLeft: 8 }}>{p.badge}</span>}<div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>/{p.slug}</div></td>
            <td>{formatMoney(p.price, p.currency)}</td><td>{p.billing_cycle}{p.billing_cycle === 'custom' ? ` (${p.custom_duration_days}d)` : ''}</td>
            <td style={{ fontSize: 12 }}>{p.limits_json.max_products < 0 ? '∞ products' : `${p.limits_json.max_products} prod`} · {p.limits_json.max_seats} seats · {Math.round((p.limits_json.storage_mb || 0) / 1024)}GB</td>
            <td style={{ fontSize: 12 }}>{Object.entries(p.features_json || {}).filter(([, v]) => v).map(([k]) => k).join(', ') || '—'}</td>
            <td>{p.is_active ? '✓' : '—'}</td>
            <td><div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}><button className="pf-btn" onClick={() => setEditing({ ...p })}>Edit</button><button className="pf-btn" onClick={() => act(p.id, 'duplicate')}>Duplicate</button><button className="pf-btn" onClick={() => act(p.id, 'archive')}>Archive</button><button className="pf-btn pf-btn-danger" onClick={() => setRemoveId(p.id)}>Delete</button></div></td>
          </tr>)}
        </tbody></table>}
      </div>

      {editing && (
        <div className="pf-card" style={{ display: 'grid', gap: 12 }}>
          <h3 style={{ margin: 0 }}>{editing.id ? 'Edit plan' : 'Create plan'}</h3>
          <div className="pf-grid pf-grid-3">
            <div><label className="pf-label">Name</label><input className="pf-input" value={editing.name || ''} onChange={(e) => set('name', e.target.value)} /></div>
            <div><label className="pf-label">Slug</label><input className="pf-input" value={editing.slug || ''} onChange={(e) => set('slug', e.target.value)} /></div>
            <div><label className="pf-label">Badge</label><input className="pf-input" value={editing.badge || ''} onChange={(e) => set('badge', e.target.value)} placeholder="Most Popular" /></div>
            <div><label className="pf-label">Description</label><input className="pf-input" value={editing.description || ''} onChange={(e) => set('description', e.target.value)} /></div>
            <div><label className="pf-label">Billing cycle</label><select className="pf-select" value={editing.billing_cycle} onChange={(e) => set('billing_cycle', e.target.value)}><option value="monthly">Monthly</option><option value="yearly">Yearly</option><option value="one_time">One-time</option><option value="custom">Custom duration</option></select></div>
            {editing.billing_cycle === 'custom' && <div><label className="pf-label">Duration (days)</label><input type="number" className="pf-input" value={editing.custom_duration_days || ''} onChange={(e) => set('custom_duration_days', +e.target.value || null)} /></div>}
            <div><label className="pf-label">Price</label><input type="number" className="pf-input" value={editing.price} onChange={(e) => set('price', +e.target.value)} /></div>
            <div><label className="pf-label">Currency</label><select className="pf-select" value={editing.currency} onChange={(e) => set('currency', e.target.value)}><option>INR</option><option>USD</option></select></div>
            <div><label className="pf-label">Compare-at price</label><input type="number" className="pf-input" value={editing.compare_at_price || ''} onChange={(e) => set('compare_at_price', +e.target.value || null)} /></div>
            <div><label className="pf-label">Max products (-1 ∞)</label><input type="number" className="pf-input" value={editing.limits_json?.max_products ?? 0} onChange={(e) => setLimit('max_products', +e.target.value)} /></div>
            <div><label className="pf-label">Max seats</label><input type="number" className="pf-input" value={editing.limits_json?.max_seats ?? 0} onChange={(e) => setLimit('max_seats', +e.target.value)} /></div>
            <div><label className="pf-label">Storage MB</label><input type="number" className="pf-input" value={editing.limits_json?.storage_mb ?? 0} onChange={(e) => setLimit('storage_mb', +e.target.value)} /></div>
            <div><label className="pf-label">Stripe price ID</label><input className="pf-input" value={(editing as any).stripe_price_id || ''} onChange={(e) => set('stripe_price_id', e.target.value)} /></div>
            <div><label className="pf-label">Razorpay plan ID</label><input className="pf-input" value={(editing as any).razorpay_plan_id || ''} onChange={(e) => set('razorpay_plan_id', e.target.value)} /></div>
          </div>
          <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap' }}>
            {Object.keys(editing.features_json || {}).length === 0 && ['custom_domain', 'white_label', 'analytics', 'priority_support'].map((k) => <span key={k}>{k}</span>)}
            {['custom_domain', 'white_label', 'analytics', 'priority_support'].map((k) => (
              <label key={k} style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 14 }}><input type="checkbox" checked={!!(editing.features_json as any)?.[k]} onChange={(e) => setFeature(k, e.target.checked)} />{k.replace(/_/g, ' ')}</label>
            ))}
            <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 14 }}><input type="checkbox" checked={!!editing.is_active} onChange={(e) => set('is_active', e.target.checked)} />Active</label>
          </div>
          <div style={{ display: 'flex', gap: 8 }}><button className="pf-btn pf-btn-primary" disabled={busy} onClick={savePlan}>{busy ? 'Saving…' : 'Save plan'}</button><button className="pf-btn" onClick={() => setEditing(null)}>Cancel</button></div>
        </div>
      )}

      <div className="pf-grid pf-grid-2">
        <div className="pf-card"><h3 style={{ marginTop: 0 }}>Add-on modules</h3>
          {addons.map((a: any) => <div key={a.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0' }}><span><strong>{a.name}</strong> <span style={{ color: 'var(--text-secondary)' }}>({a.key} · {a.unit_type})</span></span><span>{formatMoney(a.price_per_unit, a.currency)}</span></div>)}
          <div style={{ display: 'grid', gap: 8, marginTop: 12 }}>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}><input className="pf-input" style={{ maxWidth: 150 }} placeholder="key (extra_seats)" value={addonForm.key} onChange={(e) => setAddonForm({ ...addonForm, key: e.target.value })} /><input className="pf-input" style={{ maxWidth: 180 }} placeholder="Name" value={addonForm.name} onChange={(e) => setAddonForm({ ...addonForm, name: e.target.value })} /><input type="number" className="pf-input" style={{ maxWidth: 110 }} placeholder="Price/unit" value={addonForm.price_per_unit} onChange={(e) => setAddonForm({ ...addonForm, price_per_unit: +e.target.value })} />
              <select className="pf-select" style={{ maxWidth: 160 }} value={addonForm.unit_type} onChange={(e) => setAddonForm({ ...addonForm, unit_type: e.target.value })}><option value="per_seat">per_seat</option><option value="per_gb">per_gb</option><option value="per_product">per_product</option><option value="flat">flat</option><option value="per_1000_orders">per_1000_orders</option></select>
              <button className="pf-btn pf-btn-primary" onClick={async () => { try { await platformJson('/api/platform/addons', { method: 'POST', body: JSON.stringify(addonForm) }); showToast('Add-on created', 'success'); load(); } catch (e) { showToast(e instanceof Error ? e.message : 'Failed', 'error'); } }}>Add</button></div>
          </div>
        </div>
        <div className="pf-card"><h3 style={{ marginTop: 0 }}>Coupons / promos</h3>
          {coupons.map((c: any) => <div key={c.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0' }}><span><strong>{c.code}</strong> — {c.discount_type === 'percentage' ? `${c.discount_value}%` : formatMoney(c.discount_value, c.currency)} ({c.redeemed_count}/{c.max_redemptions ?? '∞'})</span><button className="pf-btn" onClick={async () => { await platformJson('/api/platform/coupons', { method: 'PATCH', body: JSON.stringify({ id: c.id, is_active: !c.is_active }) }); load(); }}>{c.is_active ? 'Disable' : 'Enable'}</button></div>)}
          {coupons.length === 0 && <p style={{ color: 'var(--text-secondary)' }}>No coupons yet.</p>}
          <div style={{ display: 'flex', gap: 8, marginTop: 12, flexWrap: 'wrap' }}><input className="pf-input" style={{ maxWidth: 150 }} placeholder="CODE10" value={couponForm.code} onChange={(e) => setCouponForm({ ...couponForm, code: e.target.value })} /><select className="pf-select" style={{ maxWidth: 140 }} value={couponForm.discount_type} onChange={(e) => setCouponForm({ ...couponForm, discount_type: e.target.value })}><option value="percentage">% off</option><option value="fixed">Fixed off</option></select><input type="number" className="pf-input" style={{ maxWidth: 110 }} value={couponForm.discount_value} onChange={(e) => setCouponForm({ ...couponForm, discount_value: +e.target.value })} /><button className="pf-btn pf-btn-primary" onClick={async () => { try { await platformJson('/api/platform/coupons', { method: 'POST', body: JSON.stringify({ ...couponForm, code: couponForm.code.toUpperCase() }) }); showToast('Coupon created', 'success'); load(); } catch (e) { showToast(e instanceof Error ? e.message : 'Failed', 'error'); } }}>Create</button></div>
        </div>
      </div>
      <ConfirmModal open={!!removeId} title="Archive this plan?" body="It will disappear from pricing. Existing subscribers keep their plan until renewal (hard delete via ?hard=1 in the API if truly unused)." confirmLabel="Archive plan" danger onCancel={() => setRemoveId(null)} onConfirm={remove} />
    </div>
  );
}
