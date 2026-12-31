'use client';
import React, { useEffect, useState } from 'react';
import { useToast } from '@/context/ToastContext';
import { platformJson, platformFetch } from '@/lib/platform/data';
import { Skeletons, StatusBadge, ConfirmModal } from '@/components/platform/ui';
import { formatMoney } from '@/lib/platform/constants';
import { 
  Plus, Search, Filter, MoreVertical, Edit, Trash2, Copy, 
  Calendar, Tag, Percent, DollarSign, ChevronLeft, ChevronRight
} from 'lucide-react';
import { motion } from 'framer-motion';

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
  plan_ids: string[];
  created_at: string;
}

interface Plan {
  id: string;
  name: string;
}

export default function DashboardCoupons() {
  const { showToast } = useToast();
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive' | 'expired'>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | 'percentage' | 'fixed'>('all');
  const [modalState, setModalState] = useState<{
    type: 'create' | 'edit' | 'delete' | null;
    coupon: Coupon | null;
  }>({ type: null, coupon: null });
  const [formData, setFormData] = useState({
    code: '',
    description: '',
    discount_type: 'percentage' as 'percentage' | 'fixed',
    discount_value: 0,
    currency: 'INR',
    max_redemptions: '',
    expires_at: '',
    is_active: true,
    plan_ids: [] as string[],
  });

  useEffect(() => {
    fetchCoupons();
    fetchPlans();
  }, []);

  const fetchCoupons = async () => {
    setLoading(true);
    try {
      const result = await platformJson<any>('/api/platform/admin?q=coupons');
      setCoupons(result.coupons || []);
    } catch (e: any) {
      showToast(e.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const fetchPlans = async () => {
    try {
      const result = await platformJson<any>('/api/platform/admin?q=plans');
      setPlans(result.plans || []);
    } catch (e) {
      console.error('Failed to fetch plans:', e);
    }
  };

  const handleAction = (type: 'create' | 'edit' | 'delete', coupon?: Coupon) => {
    if (type === 'create') {
      setFormData({
        code: '',
        description: '',
        discount_type: 'percentage',
        discount_value: 0,
        currency: 'INR',
        max_redemptions: '',
        expires_at: '',
        is_active: true,
        plan_ids: [],
      });
      setModalState({ type: 'create', coupon: null });
    } else if (type === 'edit' && coupon) {
      setFormData({
        code: coupon.code,
        description: coupon.description || '',
        discount_type: coupon.discount_type,
        discount_value: coupon.discount_value,
        currency: coupon.currency,
        max_redemptions: coupon.max_redemptions?.toString() || '',
        expires_at: coupon.expires_at ? coupon.expires_at.split('T')[0] : '',
        is_active: coupon.is_active,
        plan_ids: coupon.plan_ids || [],
      });
      setModalState({ type: 'edit', coupon });
    } else if (type === 'delete' && coupon) {
      setModalState({ type: 'delete', coupon });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const { type, coupon } = modalState;
    const data = {
      code: formData.code.toUpperCase(),
      description: formData.description,
      discount_type: formData.discount_type,
      discount_value: Number(formData.discount_value),
      currency: formData.currency,
      max_redemptions: formData.max_redemptions ? Number(formData.max_redemptions) : null,
      expires_at: formData.expires_at || null,
      is_active: formData.is_active,
      plan_ids: formData.plan_ids,
    };

    try {
      if (type === 'create') {
        await platformFetch('/api/platform/coupons', {
          method: 'POST',
          body: JSON.stringify(data),
        });
        showToast('Coupon created', 'success');
      } else if (type === 'edit' && coupon) {
        await platformFetch(`/api/platform/coupons?id=${coupon.id}`, {
          method: 'PATCH',
          body: JSON.stringify(data),
        });
        showToast('Coupon updated', 'success');
      }
      fetchCoupons();
      setModalState({ type: null, coupon: null });
    } catch (e: any) {
      showToast(e.message, 'error');
    }
  };

  const handleDelete = async () => {
    const { coupon } = modalState;
    if (!coupon) return;
    try {
      await platformFetch(`/api/platform/coupons?id=${coupon.id}`, { method: 'DELETE' });
      showToast('Coupon deleted', 'success');
      fetchCoupons();
      setModalState({ type: null, coupon: null });
    } catch (e: any) {
      showToast(e.message, 'error');
    }
  };

  const copyCode = (code: string) => {
    navigator.clipboard.writeText(code);
    showToast('Code copied', 'success');
  };

  if (loading) return <Skeletons rows={5} />;

  return (
    <div className="store-admin-page">
      <div className="page-header">
        <div>
          <h1>Coupons</h1>
          <p>Create and manage discount coupons for your store</p>
        </div>
        <button className="btn btn-primary" onClick={() => handleAction('create')}>
          <Plus size={18} /> Create Coupon
        </button>
      </div>

      <div className="stats-row">
        <div className="stat-mini">
          <span className="stat-value">{coupons.filter(c => c.is_active && (!c.expires_at || new Date(c.expires_at) > new Date())).length}</span>
          <span className="stat-label">Active</span>
        </div>
        <div className="stat-mini">
          <span className="stat-value">{coupons.reduce((sum, c) => sum + c.redeemed_count, 0)}</span>
          <span className="stat-label">Total Redemptions</span>
        </div>
        <div className="stat-mini">
          <span className="stat-value">{coupons.filter(c => c.expires_at && new Date(c.expires_at) < new Date()).length}</span>
          <span className="stat-label">Expired</span>
        </div>
        <div className="stat-mini">
          <span className="stat-value">{coupons.length}</span>
          <span className="stat-label">Total Coupons</span>
        </div>
      </div>

      <div className="filters-bar">
        <div className="search-box">
          <Search size={18} />
          <input type="search" placeholder="Search coupons..." value={search} onChange={(e) => setSearch(e.target.value)} className="search-input" />
        </div>
        <div className="filter-group">
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target as any)} className="filter-select">
            <option value="all">All Status</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
            <option value="expired">Expired</option>
          </select>
          <select value={typeFilter} onChange={(e) => setTypeFilter(e.target as any)} className="filter-select">
            <option value="all">All Types</option>
            <option value="percentage">Percentage</option>
            <option value="fixed">Fixed Amount</option>
          </select>
        </div>
      </div>

      <div className="table-container">
        <table className="data-table">
          <thead>
            <tr>
              <th>Code</th>
              <th>Type</th>
              <th>Value</th>
              <th>Usage</th>
              <th>Expires</th>
              <th>Status</th>
              <th>Applicable Plans</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {coupons
              .filter(c => {
                const matchesSearch = c.code.toLowerCase().includes(search.toLowerCase()) || c.description?.toLowerCase().includes(search.toLowerCase());
                const matchesStatus = statusFilter === 'all' || 
                  (statusFilter === 'active' && c.is_active && (!c.expires_at || new Date(c.expires_at) > new Date())) ||
                  (statusFilter === 'inactive' && !c.is_active) ||
                  (statusFilter === 'expired' && c.expires_at && new Date(c.expires_at) < new Date());
                const matchesType = typeFilter === 'all' || c.discount_type === typeFilter;
                return matchesSearch && matchesStatus && matchesType;
              })
              .map((coupon) => (
              <tr key={coupon.id}>
                <td>
                  <div className="coupon-code-cell">
                    <code>{coupon.code}</code>
                    <button className="copy-btn" onClick={() => copyCode(coupon.code)} title="Copy code">
                      <Copy size={14} />
                    </button>
                  </div>
                </td>
                <td>
                  <span className={`coupon-type ${coupon.discount_type}`}>
                    {coupon.discount_type === 'percentage' ? <Percent size={14} /> : <DollarSign size={14} />}
                    {coupon.discount_type === 'percentage' ? 'Percentage' : 'Fixed Amount'}
                  </span>
                </td>
                <td>
                  {coupon.discount_type === 'percentage' 
                    ? `${coupon.discount_value}%` 
                    : formatMoney(coupon.discount_value, coupon.currency)}
                </td>
                <td>
                  <div className="usage-bar">
                    <span>{coupon.redeemed_count}</span>
                    {coupon.max_redemptions && (
                      <>
                        <span>/</span>
                        <span>{coupon.max_redemptions}</span>
                        <div className="usage-progress">
                          <div style={{ width: `${Math.min(100, (coupon.redeemed_count / coupon.max_redemptions) * 100)}%` }} />
                        </div>
                      </>
                    )}
                  </div>
                </td>
                <td>
                  {coupon.expires_at ? (
                    <>
                      <Calendar size={14} />
                      <span>{new Date(coupon.expires_at).toLocaleDateString()}</span>
                      {new Date(coupon.expires_at) < new Date() && <span className="expired-badge">Expired</span>}
                    </>
                  ) : (
                    <span className="text-muted">No expiry</span>
                  )}
                </td>
                <td><StatusBadge status={coupon.is_active ? 'active' : 'inactive'} /></td>
                <td>
                  {coupon.plan_ids.length === 0 ? (
                    <span className="text-muted">All plans</span>
                  ) : (
                    <div className="plan-tags">
                      {coupon.plan_ids.map(pid => {
                        const plan = plans.find(p => p.id === pid);
                        return <span key={pid} className="plan-tag">{plan?.name || pid.slice(0, 8)}</span>;
                      })}
                    </div>
                  )}
                </td>
                <td>
                  <div className="action-menu">
                    <button className="action-trigger"><MoreVertical size={18} /></button>
                    <div className="action-dropdown">
                      <button onClick={() => handleAction('edit', coupon)} className="dropdown-item">
                        <Edit size={14} /> Edit
                      </button>
                      <button onClick={() => copyCode(coupon.code)} className="dropdown-item">
                        <Copy size={14} /> Copy Code
                      </button>
                      <hr className="dropdown-divider" />
                      <button onClick={() => handleAction('delete', coupon)} className="dropdown-item danger">
                        <Trash2 size={14} /> Delete
                      </button>
                    </div>
                  </div>
                </td>
              </tr>
            ))}
            {coupons.length === 0 && <tr><td colSpan={8} className="text-center">No coupons found</td></tr>}
          </tbody>
        </table>
      </div>

      {/* Modals */}
      <div className="modal-overlay" style={{ display: modalState.type ? 'flex' : 'none' }}>
        <div className="modal-content">
          <div className="modal-header">
            <h2>{modalState.type === 'create' ? 'Create Coupon' : modalState.type === 'edit' ? 'Edit Coupon' : 'Delete Coupon'}</h2>
            <button className="modal-close" onClick={() => setModalState({ type: null, coupon: null })}>×</button>
          </div>
          {modalState.type !== 'delete' ? (
            <form onSubmit={handleSubmit} className="modal-form">
              <div className="form-grid">
                <div className="form-group">
                  <label>Coupon Code *</label>
                  <input 
                    type="text" 
                    value={formData.code} 
                    onChange={(e) => setFormData(prev => ({ ...prev, code: e.target.value.toUpperCase() }))} 
                    required
                    placeholder="SAVE20"
                  />
                </div>
                <div className="form-group">
                  <label>Discount Type *</label>
                  <select value={formData.discount_type} onChange={(e) => setFormData(prev => ({ ...prev, discount_type: e.target.value as 'percentage' | 'fixed' }))}>
                    <option value="percentage">Percentage</option>
                    <option value="fixed">Fixed Amount</option>
                  </select>
                </div>
                <div className="form-group">
                  <label>Discount Value *</label>
                  <input 
                    type="number" 
                    step={formData.discount_type === 'percentage' ? '1' : '0.01'}
                    value={formData.discount_value} 
                    onChange={(e) => setFormData(prev => ({ ...prev, discount_value: Number(e.target.value) }))} 
                    required
                    min={formData.discount_type === 'percentage' ? 1 : 0.01}
                    max={formData.discount_type === 'percentage' ? 100 : 1000000}
                  />
                </div>
                <div className="form-group">
                  <label>Currency</label>
                  <select value={formData.currency} onChange={(e) => setFormData(prev => ({ ...prev, currency: e.target.value }))}>
                    <option value="INR">INR</option>
                    <option value="USD">USD</option>
                  </select>
                </div>
                <div className="form-group">
                  <label>Max Redemptions</label>
                  <input 
                    type="number" 
                    value={formData.max_redemptions} 
                    onChange={(e) => setFormData(prev => ({ ...prev, max_redemptions: e.target.value }))} 
                    min="1"
                    placeholder="Unlimited"
                  />
                </div>
                <div className="form-group">
                  <label>Expires At</label>
                  <input 
                    type="date" 
                    value={formData.expires_at} 
                    onChange={(e) => setFormData(prev => ({ ...prev, expires_at: e.target.value }))} 
                  />
                </div>
              </div>

              <div className="form-group full-width">
                <label>Description</label>
                <textarea 
                  value={formData.description} 
                  onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))} 
                  rows={2}
                  placeholder="Optional description"
                />
              </div>

              <div className="form-section">
                <h3>Applicable Plans</h3>
                <div className="plan-checkboxes">
                  {plans.map(plan => (
                    <label key={plan.id} className="checkbox-label">
                      <input
                        type="checkbox"
                        checked={formData.plan_ids.includes(plan.id)}
                        onChange={(e) => setFormData(prev => ({
                          ...prev,
                          plan_ids: e.target.checked
                            ? [...prev.plan_ids, plan.id]
                            : prev.plan_ids.filter(id => id !== plan.id)
                        }))}
                      />
                      <span>{plan.name}</span>
                    </label>
                  ))}
                </div>
                <p className="form-hint">Leave empty to apply to all plans</p>
              </div>

              <div className="form-group checkbox-group">
                <label className="checkbox-label">
                  <input 
                    type="checkbox" 
                    checked={formData.is_active} 
                    onChange={(e) => setFormData(prev => ({ ...prev, is_active: e.target.checked }))} 
                  />
                  <span>Active</span>
                </label>
              </div>

              <div className="form-actions">
                <button type="button" className="btn btn-secondary" onClick={() => setModalState({ type: null, coupon: null })}>Cancel</button>
                <button type="submit" className="btn btn-primary">{modalState.type === 'create' ? 'Create Coupon' : 'Update Coupon'}</button>
              </div>
            </form>
          ) : (
            <div className="modal-confirm">
              <p>Are you sure you want to delete <strong>{modalState.coupon?.code}</strong>?</p>
              <p className="text-muted">This action cannot be undone.</p>
              <div className="form-actions">
                <button className="btn btn-secondary" onClick={() => setModalState({ type: null, coupon: null })}>Cancel</button>
                <button className="btn btn-danger" onClick={handleDelete}>Delete</button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}