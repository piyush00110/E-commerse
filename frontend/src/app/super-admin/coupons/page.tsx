'use client';
import React, { useCallback, useEffect, useState } from 'react';
import { useToast } from '@/context/ToastContext';
import { platformJson, platformFetch } from '@/lib/platform/data';
import { Skeletons, StatusBadge, ConfirmModal } from '@/components/platform/ui';
import { formatMoney } from '@/lib/platform/constants';
import { Plus, Edit, Trash2, Tag, RefreshCw, Search } from 'lucide-react';

interface Coupon {
  id: string;
  code: string;
  description: string | null;
  discount_type: 'percentage' | 'fixed';
  discount_value: number;
  currency: string;
  max_redemptions: number | null;
  redeemed_count: number;
  expires_at: string | null;
  is_active: boolean;
  plan_ids: string[] | null;
  created_at: string;
}

interface PlanLite { id: string; name: string }

const emptyForm = {
  code: '',
  description: '',
  discount_type: 'percentage' as 'percentage' | 'fixed',
  discount_value: 10,
  currency: 'INR',
  max_redemptions: '',
  expires_at: '',
  is_active: true,
  plan_ids: [] as string[],
};

export default function SuperAdminCoupons() {
  const { showToast } = useToast();
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [plans, setPlans] = useState<PlanLite[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [modal, setModal] = useState<{ type: 'create' | 'edit'; coupon: Coupon | null } | null>(null);
  const [deleting, setDeleting] = useState<Coupon | null>(null);
  const [form, setForm] = useState({ ...emptyForm });
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [c, p] = await Promise.all([
        platformJson<any>('/api/platform/admin?q=coupons'),
        platformJson<any>('/api/platform/admin?q=plans'),
      ]);
      setCoupons(c.coupons || []);
      setPlans((p.plans || []).map((x: any) => ({ id: x.id, name: x.name })));
    } catch (e: any) {
      showToast(e.message || 'Failed to load coupons', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => { load(); }, [load]);

  const openCreate = () => { setForm({ ...emptyForm }); setModal({ type: 'create', coupon: null }); };
  const openEdit = (coupon: Coupon) => {
    setForm({
      code: coupon.code,
      description: coupon.description || '',
      discount_type: coupon.discount_type,
      discount_value: Number(coupon.discount_value),
      currency: coupon.currency || 'INR',
      max_redemptions: coupon.max_redemptions != null ? String(coupon.max_redemptions) : '',
      expires_at: coupon.expires_at ? coupon.expires_at.slice(0, 10) : '',
      is_active: coupon.is_active,
      plan_ids: coupon.plan_ids || [],
    });
    setModal({ type: 'edit', coupon });
  };

  const togglePlan = (planId: string) => {
    setForm((f) => ({
      ...f,
      plan_ids: f.plan_ids.includes(planId) ? f.plan_ids.filter((p) => p !== planId) : [...f.plan_ids, planId],
    }));
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modal) return;
    setSaving(true);
    const payload = {
      code: form.code.trim().toUpperCase(),
      description: form.description || null,
      discount_type: form.discount_type,
      discount_value: Number(form.discount_value),
      currency: form.currency,
      max_redemptions: form.max_redemptions ? Number(form.max_redemptions) : null,
      expires_at: form.expires_at || null,
      is_active: form.is_active,
      plan_ids: form.plan_ids,
    };
    try {
      if (modal.type === 'create') {
        await platformJson('/api/platform/admin?q=coupons', { method: 'POST', body: JSON.stringify(payload) });
        showToast('Coupon created', 'success');
      } else if (modal.coupon) {
        await platformJson(`/api/platform/admin?q=coupons&id=${modal.coupon.id}`, { method: 'PATCH', body: JSON.stringify(payload) });
        showToast('Coupon updated', 'success');
      }
      setModal(null);
      load();
    } catch (e: any) {
      showToast(e.message || 'Save failed', 'error');
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (coupon: Coupon) => {
    try {
      await platformJson(`/api/platform/admin?q=coupons&id=${coupon.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ is_active: !coupon.is_active }),
      });
      showToast(coupon.is_active ? 'Coupon disabled' : 'Coupon enabled', 'success');
      load();
    } catch (e: any) {
      showToast(e.message || 'Update failed', 'error');
    }
  };

  const remove = async () => {
    if (!deleting) return;
    try {
      await platformJson(`/api/platform/admin?q=coupons&id=${deleting.id}`, { method: 'DELETE' });
      showToast('Coupon deleted', 'success');
      setDeleting(null);
      load();
    } catch (e: any) {
      showToast(e.message || 'Delete failed', 'error');
    }
  };

  const filtered = coupons.filter((c) =>
    !search.trim() || c.code.toLowerCase().includes(search.trim().toLowerCase()) ||
    (c.description || '').toLowerCase().includes(search.trim().toLowerCase()));

  const planName = (id: string) => plans.find((p) => p.id === id)?.name || id.slice(0, 8);

  return (
    <div className="super-admin-page">
      <div className="page-header">
        <div>
          <h1>Coupons &amp; Promo Codes</h1>
          <p>Create, edit, enable/disable or remove discounts applied at plan checkout</p>
        </div>
        <div className="header-actions">
          <button className="btn btn-secondary" onClick={load} disabled={loading}>
            <RefreshCw size={16} /> Refresh
          </button>
          <button className="btn btn-primary" onClick={openCreate}>
            <Plus size={16} /> New Coupon
          </button>
        </div>
      </div>

      <div className="filters-bar">
        <div className="search-box">
          <Search size={18} />
          <input type="search" placeholder="Search coupon code or description..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
      </div>

      {loading ? <Skeletons rows={6} /> : (
        <div className="table-container">
          <table className="data-table">
            <thead>
              <tr>
                <th>Code</th>
                <th>Discount</th>
                <th>Plans</th>
                <th>Usage</th>
                <th>Expires</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((c) => (
                <tr key={c.id}>
                  <td>
                    <div className="coupon-code-cell">
                      <Tag size={14} />
                      <strong>{c.code}</strong>
                    </div>
                    {c.description && <small className="text-muted">{c.description}</small>}
                  </td>
                  <td>
                    {c.discount_type === 'percentage'
                      ? `${Number(c.discount_value)}%`
                      : formatMoney(Number(c.discount_value), c.currency || 'INR')}
                  </td>
                  <td>
                    {c.plan_ids && c.plan_ids.length > 0
                      ? c.plan_ids.map(planName).join(', ')
                      : <span className="text-muted">All plans</span>}
                  </td>
                  <td>{c.redeemed_count}/{c.max_redemptions ?? '∞'}</td>
                  <td>{c.expires_at ? new Date(c.expires_at).toLocaleDateString() : <span className="text-muted">Never</span>}</td>
                  <td><StatusBadge status={c.is_active ? 'active' : 'inactive'} /></td>
                  <td>
                    <div className="action-buttons">
                      <button className="btn btn-sm btn-secondary" onClick={() => toggleActive(c)}>
                        {c.is_active ? 'Disable' : 'Enable'}
                      </button>
                      <button className="btn btn-sm btn-secondary" onClick={() => openEdit(c)} title="Edit coupon">
                        <Edit size={14} />
                      </button>
                      <button className="btn btn-sm btn-secondary" onClick={() => setDeleting(c)} title="Delete coupon">
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr><td colSpan={7} className="text-center">No coupons yet. Create your first promo code.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      <div className="modal-overlay" style={{ display: modal ? 'flex' : 'none' }}>
        <div className="modal-content">
          <div className="modal-header">
            <h2>{modal?.type === 'edit' ? 'Edit Coupon' : 'Create Coupon'}</h2>
            <button className="modal-close" onClick={() => setModal(null)} aria-label="Close">×</button>
          </div>
          <form className="modal-form" onSubmit={submit}>
            <div className="form-grid">
              <div className="form-group">
                <label>Code *</label>
                <input
                  type="text"
                  value={form.code}
                  onChange={(e) => setForm((f) => ({ ...f, code: e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, '') }))}
                  required
                  minLength={3}
                  maxLength={40}
                  placeholder="LAUNCH20"
                />
              </div>
              <div className="form-group">
                <label>Description</label>
                <input
                  type="text"
                  value={form.description}
                  onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                  placeholder="Launch offer"
                />
              </div>
              <div className="form-group">
                <label>Discount Type *</label>
                <select
                  value={form.discount_type}
                  onChange={(e) => setForm((f) => ({ ...f, discount_type: e.target.value as 'percentage' | 'fixed' }))}
                >
                  <option value="percentage">Percentage (%)</option>
                  <option value="fixed">Fixed amount</option>
                </select>
              </div>
              <div className="form-group">
                <label>Discount Value *</label>
                <input
                  type="number"
                  step="0.01"
                  min={0}
                  max={form.discount_type === 'percentage' ? 100 : undefined}
                  value={form.discount_value}
                  onChange={(e) => setForm((f) => ({ ...f, discount_value: Number(e.target.value) }))}
                  required
                />
              </div>
              <div className="form-group">
                <label>Currency</label>
                <select value={form.currency} onChange={(e) => setForm((f) => ({ ...f, currency: e.target.value }))}>
                  <option value="INR">INR</option>
                  <option value="USD">USD</option>
                </select>
              </div>
              <div className="form-group">
                <label>Max Redemptions</label>
                <input
                  type="number"
                  min={1}
                  value={form.max_redemptions}
                  onChange={(e) => setForm((f) => ({ ...f, max_redemptions: e.target.value }))}
                  placeholder="Unlimited"
                />
              </div>
              <div className="form-group">
                <label>Expires At</label>
                <input
                  type="date"
                  value={form.expires_at}
                  onChange={(e) => setForm((f) => ({ ...f, expires_at: e.target.value }))}
                />
              </div>
              <div className="form-group checkbox-group">
                <label className="checkbox-label">
                  <input
                    type="checkbox"
                    checked={form.is_active}
                    onChange={(e) => setForm((f) => ({ ...f, is_active: e.target.checked }))}
                  />
                  <span>Active</span>
                </label>
              </div>
              <div className="form-group full-width">
                <label>Restrict to Plans (leave empty for all plans)</label>
                <div className="features-list">
                  {plans.map((p) => (
                    <label key={p.id} className="feature-toggle">
                      <input
                        type="checkbox"
                        checked={form.plan_ids.includes(p.id)}
                        onChange={() => togglePlan(p.id)}
                      />
                      <span>{p.name}</span>
                    </label>
                  ))}
                  {plans.length === 0 && <span className="text-muted">No plans loaded</span>}
                </div>
              </div>
            </div>
            <div className="form-actions">
              <button type="button" className="btn btn-secondary" onClick={() => setModal(null)}>Cancel</button>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? 'Saving...' : modal?.type === 'edit' ? 'Save Changes' : 'Create Coupon'}
              </button>
            </div>
          </form>
        </div>
      </div>

      <ConfirmModal
        open={!!deleting}
        title="Delete coupon?"
        body={deleting ? `Delete coupon ${deleting.code}? This cannot be undone.` : ''}
        confirmLabel="Delete coupon"
        danger
        onCancel={() => setDeleting(null)}
        onConfirm={remove}
      />
    </div>
  );
}
