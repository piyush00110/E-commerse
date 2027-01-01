'use client';
import React, { useEffect, useState } from 'react';
import { useToast } from '@/context/ToastContext';
import { platformJson, platformFetch } from '@/lib/platform/data';
import { Skeletons, StatusBadge, ConfirmModal, Meter } from '@/components/platform/ui';
import { formatMoney } from '@/lib/platform/constants';
import { 
  Plus, Edit, Trash2, Copy, Archive, MoreVertical, 
  Shield, DollarSign, Layers, Tag, Zap, 
  ChevronDown, ChevronUp
} from 'lucide-react';
import { motion } from 'framer-motion';

interface Plan {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  badge: string | null;
  billing_cycle: string;
  custom_duration_days: number | null;
  price: number;
  currency: string;
  compare_at_price: number | null;
  limits_json: Record<string, any>;
  features_json: Record<string, any>;
  is_active: boolean;
  is_custom: boolean;
  sort_order: number;
  stripe_price_id: string | null;
  razorpay_plan_id: string | null;
  created_at: string;
  updated_at: string;
}

interface Addon {
  id: string;
  key: string;
  name: string;
  description: string | null;
  price_per_unit: number;
  unit_type: string;
  currency: string;
  is_active: boolean;
  sort_order: number;
}

export default function SuperAdminPlans() {
  const { showToast } = useToast();
  const [plans, setPlans] = useState<Plan[]>([]);
  const [addons, setAddons] = useState<Addon[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'plans' | 'addons'>('plans');
  const [modalState, setModalState] = useState<{
    type: 'create' | 'edit' | 'delete' | 'duplicate' | 'archive' | null;
    plan: Plan | null;
  }>({ type: null, plan: null });
  const [formData, setFormData] = useState<Partial<Plan>>({
    name: '',
    slug: '',
    description: '',
    badge: '',
    billing_cycle: 'monthly',
    custom_duration_days: null,
    price: 0,
    currency: 'INR',
    compare_at_price: 0,
    is_active: true,
    is_custom: false,
    sort_order: 0,
    limits_json: { max_products: 100, max_seats: 5, storage_mb: 1000, max_orders_per_month: 1000 },
    features_json: { analytics: true, custom_domain: true, api_access: false, priority_support: false },
  });
  const [bulkBusy, setBulkBusy] = useState<'plans' | 'addons' | null>(null);
  const [addonModal, setAddonModal] = useState<{ type: 'create' | 'edit'; addon?: Addon } | null>(null);
  const [addonForm, setAddonForm] = useState({
    key: '', name: '', description: '', price_per_unit: 0, unit_type: 'flat', currency: 'INR', is_active: true,
  });

  const activateAll = async (kind: 'plans' | 'addons') => {
    setBulkBusy(kind);
    try {
      await platformFetch(`/api/platform/admin?q=${kind}&bulk=activate`, { method: 'POST', body: '{}' });
      showToast(`All ${kind} activated`, 'success');
      fetchData();
    } catch (e: any) {
      showToast(e.message || 'Bulk update failed', 'error');
    } finally {
      setBulkBusy(null);
    }
  };

  const openAddon = (addon?: Addon) => {
    if (addon) {
      setAddonForm({
        key: addon.key,
        name: addon.name,
        description: addon.description || '',
        price_per_unit: Number(addon.price_per_unit),
        unit_type: addon.unit_type,
        currency: addon.currency,
        is_active: addon.is_active,
      });
      setAddonModal({ type: 'edit', addon });
    } else {
      setAddonForm({ key: '', name: '', description: '', price_per_unit: 0, unit_type: 'flat', currency: 'INR', is_active: true });
      setAddonModal({ type: 'create' });
    }
  };

  const saveAddon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!addonModal) return;
    try {
      if (addonModal.type === 'create') {
        await platformJson('/api/platform/admin?q=addons', { method: 'POST', body: JSON.stringify(addonForm) });
        showToast('Add-on created', 'success');
      } else if (addonModal.addon) {
        await platformJson(`/api/platform/admin?q=addons&id=${addonModal.addon.id}`, { method: 'PATCH', body: JSON.stringify(addonForm) });
        showToast('Add-on updated', 'success');
      }
      setAddonModal(null);
      fetchData();
    } catch (e: any) {
      showToast(e.message || 'Save failed', 'error');
    }
  };

  const toggleAddon = async (addon: Addon) => {
    try {
      await platformJson(`/api/platform/admin?q=addons&id=${addon.id}`, { method: 'PATCH', body: JSON.stringify({ is_active: !addon.is_active }) });
      showToast(addon.is_active ? 'Add-on disabled' : 'Add-on enabled', 'success');
      fetchData();
    } catch (e: any) {
      showToast(e.message || 'Update failed', 'error');
    }
  };

  const deleteAddon = async (addon: Addon) => {
    if (typeof window !== 'undefined' && !window.confirm(`Delete add-on "${addon.name}"?`)) return;
    try {
      await platformJson(`/api/platform/admin?q=addons&id=${addon.id}`, { method: 'DELETE' });
      showToast('Add-on deleted', 'success');
      fetchData();
    } catch (e: any) {
      showToast(e.message || 'Delete failed', 'error');
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [plansResult, addonsResult] = await Promise.all([
        platformJson<any>('/api/platform/admin?q=plans'),
        platformJson<any>('/api/platform/admin?q=addons'),
      ]);
      setPlans(plansResult.plans || []);
      setAddons(addonsResult.addons || []);
    } catch (e: any) {
      showToast(e.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const resetForm = (plan?: Plan) => {
    if (plan) {
      setFormData({
        name: plan.name,
        slug: plan.slug,
        description: plan.description || '',
        badge: plan.badge || '',
        billing_cycle: plan.billing_cycle,
        custom_duration_days: plan.custom_duration_days,
        price: Number(plan.price),
        currency: plan.currency,
        compare_at_price: Number(plan.compare_at_price) || 0,
        is_active: plan.is_active,
        is_custom: plan.is_custom,
        sort_order: plan.sort_order,
        limits_json: plan.limits_json || { max_products: 100, max_seats: 5, storage_mb: 1000, max_orders_per_month: 1000 },
        features_json: plan.features_json || { analytics: true, custom_domain: true, api_access: false, priority_support: false },
      });
    } else {
      setFormData({
        name: '',
        slug: '',
        description: '',
        badge: '',
        billing_cycle: 'monthly',
        custom_duration_days: null,
        price: 0,
        currency: 'INR',
        compare_at_price: 0,
        is_active: true,
        is_custom: false,
        sort_order: 0,
        limits_json: { max_products: 100, max_seats: 5, storage_mb: 1000, max_orders_per_month: 1000 },
        features_json: { analytics: true, custom_domain: true, api_access: false, priority_support: false },
      });
    }
  };

  const handleAction = (type: 'create' | 'edit' | 'delete' | 'duplicate' | 'archive', plan?: Plan) => {
    if (type === 'create') {
      resetForm();
      setModalState({ type: 'create', plan: null });
    } else if (type === 'edit' && plan) {
      resetForm(plan);
      setModalState({ type: 'edit', plan });
    } else if (type === 'duplicate' && plan) {
      resetForm({ ...plan, name: `${plan.name} (Copy)`, slug: `${plan.slug}-copy`, is_custom: true });
      setModalState({ type: 'create', plan: null });
    } else if (type === 'archive' && plan) {
      setModalState({ type: 'archive', plan });
    } else if (type === 'delete' && plan) {
      setModalState({ type: 'delete', plan });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const { type, plan } = modalState;
    const data = { ...formData, limits_json: JSON.stringify(formData.limits_json), features_json: JSON.stringify(formData.features_json) };

    try {
      if (type === 'create') {
        await platformFetch('/api/platform/admin?q=plans', {
          method: 'POST',
          body: JSON.stringify(data),
        });
        showToast('Plan created', 'success');
      } else if (type === 'edit' && plan) {
        await platformFetch(`/api/platform/admin?q=plans&id=${plan.id}`, {
          method: 'PATCH',
          body: JSON.stringify(data),
        });
        showToast('Plan updated', 'success');
      } else if (type === 'archive' && plan) {
        await platformFetch(`/api/platform/admin?q=plans&id=${plan.id}`, {
          method: 'PATCH',
          body: JSON.stringify({ is_active: false }),
        });
        showToast('Plan archived', 'success');
      } else if (type === 'delete' && plan) {
        await platformFetch(`/api/platform/admin?q=plans&id=${plan.id}`, {
          method: 'DELETE',
        });
        showToast('Plan deleted', 'success');
      }
      fetchData();
      setModalState({ type: null, plan: null });
    } catch (e: any) {
      showToast(e.message, 'error');
    }
  };

  const handleInputChange = (field: string, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleJsonChange = (field: 'limits_json' | 'features_json', key: string, value: any) => {
    setFormData(prev => ({
      ...prev,
      [field]: { ...prev[field], [key]: value }
    }));
  };

  if (loading) return <Skeletons rows={5} />;

  return (
    <div className="super-admin-page">
      {/* Page Header */}
      <div className="page-header">
        <div>
          <h1>Plans & Add-ons Management</h1>
          <p>Create, edit, and manage subscription plans and add-on modules</p>
        </div>
        <div className="header-actions">
          <button className="btn btn-secondary" onClick={() => activateAll('plans')} disabled={bulkBusy !== null}>
            <Zap size={16} /> {bulkBusy === 'plans' ? 'Activating...' : 'Activate all plans'}
          </button>
          <button className="btn btn-secondary" onClick={() => activateAll('addons')} disabled={bulkBusy !== null}>
            <Zap size={16} /> {bulkBusy === 'addons' ? 'Activating...' : 'Activate all services'}
          </button>
          <button className="btn btn-primary" onClick={() => handleAction('create')}>
            <Plus size={18} /> Create Plan
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="tabs">
        <button 
          className={activeTab === 'plans' ? 'active' : ''} 
          onClick={() => setActiveTab('plans')}
        >
          <Layers size={18} /> Plans ({plans.length})
        </button>
        <button 
          className={activeTab === 'addons' ? 'active' : ''} 
          onClick={() => setActiveTab('addons')}
        >
          <Tag size={18} /> Add-ons ({addons.length})
        </button>
      </div>

      {/* Plans Tab */}
      {activeTab === 'plans' && (
        <div className="plans-grid">
          {plans.map((plan) => (
            <motion.div key={plan.id} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="plan-card">
              <div className="plan-header">
                <div className="plan-badge-row">
                  {plan.badge && <span className="plan-badge">{plan.badge}</span>}
                  {plan.is_custom && <span className="custom-badge">Custom</span>}
                  {!plan.is_active && <span className="archived-badge">Archived</span>}
                </div>
                <div className="plan-actions">
                  <div className="action-menu">
                    <button className="action-trigger"><MoreVertical size={18} /></button>
                    <div className="action-dropdown">
                      <button onClick={() => handleAction('edit', plan)} className="dropdown-item">
                        <Edit size={14} /> Edit
                      </button>
                      <button onClick={() => handleAction('duplicate', plan)} className="dropdown-item">
                        <Copy size={14} /> Duplicate
                      </button>
                      {plan.is_active ? (
                        <button onClick={() => handleAction('archive', plan)} className="dropdown-item warning">
                          <Archive size={14} /> Archive
                        </button>
                      ) : (
                        <button onClick={() => handleAction('edit', { ...plan, is_active: true })} className="dropdown-item">
                          <Archive size={14} /> Restore
                        </button>
                      )}
                      <hr className="dropdown-divider" />
                      <button onClick={() => handleAction('delete', plan)} className="dropdown-item danger">
                        <Trash2 size={14} /> Delete
                      </button>
                    </div>
                  </div>
                </div>
              </div>
              <div className="plan-body">
                <h3>{plan.name}</h3>
                {plan.description && <p className="plan-description">{plan.description}</p>}
                <div className="plan-price">
                  <span className="price-amount">{formatMoney(plan.price, plan.currency)}</span>
                  <span className="price-period">
                    /{plan.billing_cycle === 'monthly' ? 'mo' : plan.billing_cycle === 'yearly' ? 'yr' : plan.billing_cycle}
                  </span>
                  {plan.compare_at_price && (
                    <span className="compare-price">{formatMoney(plan.compare_at_price, plan.currency)}</span>
                  )}
                </div>
                <div className="plan-cycle">
                  <span className="cycle-badge">{plan.billing_cycle}</span>
                  {plan.custom_duration_days && <span>{plan.custom_duration_days} days</span>}
                </div>
              </div>
              <div className="plan-limits">
                <h4>Limits</h4>
                <div className="limits-grid">
                  <Meter 
                    label="Products" 
                    used={0} 
                    limit={plan.limits_json?.max_products || 0} 
                    suffix=" products"
                  />
                  <Meter 
                    label="Team Seats" 
                    used={0} 
                    limit={plan.limits_json?.max_seats || 0} 
                    suffix=" seats"
                  />
                  <Meter 
                    label="Storage" 
                    used={0} 
                    limit={plan.limits_json?.storage_mb || 0} 
                    suffix=" MB"
                  />
                  <Meter 
                    label="Orders/Month" 
                    used={0} 
                    limit={plan.limits_json?.max_orders_per_month || 0} 
                    suffix=" orders"
                  />
                </div>
              </div>
              <div className="plan-features">
                <h4>Features</h4>
                <div className="features-list">
                  {Object.entries(plan.features_json || {}).map(([key, value]) => (
                    <span key={key} className={`feature-tag ${value ? 'enabled' : 'disabled'}`}>
                      {value ? <CheckCircle size={12} /> : <XCircle size={12} />}
                      {key.replace(/_/g, ' ')}
                    </span>
                  ))}
                </div>
              </div>
              <div className="plan-footer">
                <span className="plan-id">ID: {plan.id.slice(0, 8)}...</span>
                <span className="plan-date">Created: {new Date(plan.created_at).toLocaleDateString()}</span>
              </div>
            </motion.div>
          ))}
          {plans.length === 0 && (
            <div className="empty-state">
              <Layers size={48} />
              <h3>No plans yet</h3>
              <p>Create your first subscription plan</p>
              <button className="btn btn-primary" onClick={() => handleAction('create')}>
                <Plus size={18} /> Create Plan
              </button>
            </div>
          )}
        </div>
      )}

      {/* Add-ons Tab */}
      {activeTab === 'addons' && (
        <div className="table-container">
          <div className="dashboard-header" style={{ padding: '16px 16px 0' }}>
            <div>
              <h3 style={{ margin: 0 }}>Add-on services ({addons.length})</h3>
              <p style={{ margin: '4px 0 0' }}>Enable, price and manage optional modules sold with plans</p>
            </div>
            <button className="btn btn-primary" onClick={() => openAddon()}>
              <Plus size={16} /> New Add-on
            </button>
          </div>
          <table className="data-table">
            <thead>
              <tr>
                <th>Add-on</th>
                <th>Key</th>
                <th>Unit Type</th>
                <th>Price/Unit</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {addons.map((addon) => (
                <tr key={addon.id}>
                  <td>
                    <div className="addon-info">
                      <span className="addon-name">{addon.name}</span>
                      {addon.description && <span className="addon-desc">{addon.description}</span>}
                    </div>
                  </td>
                  <td><code>{addon.key}</code></td>
                  <td><span className="unit-badge">{addon.unit_type}</span></td>
                  <td>{formatMoney(addon.price_per_unit, addon.currency)}</td>
                  <td><StatusBadge status={addon.is_active ? 'active' : 'inactive'} /></td>
                  <td>
                    <div className="action-buttons">
                      <button className="btn btn-sm btn-secondary" onClick={() => toggleAddon(addon)}>
                        {addon.is_active ? 'Disable' : 'Enable'}
                      </button>
                      <button className="btn btn-sm btn-secondary" onClick={() => openAddon(addon)} title="Edit add-on">
                        <Edit size={14} />
                      </button>
                      <button className="btn btn-sm btn-secondary" onClick={() => deleteAddon(addon)} title="Delete add-on">
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {addons.length === 0 && (
                <tr><td colSpan={6} className="text-center">No add-ons configured</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Add-on Modal */}
      <div className="modal-overlay" style={{ display: addonModal ? 'flex' : 'none' }}>
        <div className="modal-content">
          <div className="modal-header">
            <h2>{addonModal?.type === 'edit' ? 'Edit Add-on' : 'Create Add-on'}</h2>
            <button className="modal-close" onClick={() => setAddonModal(null)} aria-label="Close">×</button>
          </div>
          <form className="modal-form" onSubmit={saveAddon}>
            <div className="form-grid">
              <div className="form-group">
                <label>Name *</label>
                <input type="text" value={addonForm.name} onChange={(e) => setAddonForm((f) => ({ ...f, name: e.target.value }))} required />
              </div>
              <div className="form-group">
                <label>Key *</label>
                <input type="text" value={addonForm.key} onChange={(e) => setAddonForm((f) => ({ ...f, key: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '_') }))} required disabled={addonModal?.type === 'edit'} />
              </div>
              <div className="form-group">
                <label>Price per unit *</label>
                <input type="number" step="0.01" min={0} value={addonForm.price_per_unit} onChange={(e) => setAddonForm((f) => ({ ...f, price_per_unit: Number(e.target.value) }))} required />
              </div>
              <div className="form-group">
                <label>Unit Type *</label>
                <select value={addonForm.unit_type} onChange={(e) => setAddonForm((f) => ({ ...f, unit_type: e.target.value }))}>
                  <option value="flat">Flat (one-time)</option>
                  <option value="per_unit">Per unit</option>
                  <option value="per_seat">Per seat</option>
                  <option value="per_gb">Per GB</option>
                </select>
              </div>
              <div className="form-group">
                <label>Currency</label>
                <select value={addonForm.currency} onChange={(e) => setAddonForm((f) => ({ ...f, currency: e.target.value }))}>
                  <option value="INR">INR</option>
                  <option value="USD">USD</option>
                </select>
              </div>
              <div className="form-group checkbox-group">
                <label className="checkbox-label">
                  <input type="checkbox" checked={addonForm.is_active} onChange={(e) => setAddonForm((f) => ({ ...f, is_active: e.target.checked }))} />
                  <span>Active</span>
                </label>
              </div>
              <div className="form-group full-width">
                <label>Description</label>
                <textarea rows={3} value={addonForm.description} onChange={(e) => setAddonForm((f) => ({ ...f, description: e.target.value }))} />
              </div>
            </div>
            <div className="form-actions">
              <button type="button" className="btn btn-secondary" onClick={() => setAddonModal(null)}>Cancel</button>
              <button type="submit" className="btn btn-primary">{addonModal?.type === 'edit' ? 'Save Changes' : 'Create Add-on'}</button>
            </div>
          </form>
        </div>
      </div>

      {/* Plan Modal */}
      <div className="modal-overlay" style={{ display: modalState.type ? 'flex' : 'none' }}>
        <div className="modal-content plan-modal">
          <div className="modal-header">
            <h2>{modalState.type === 'create' ? 'Create Plan' : modalState.type === 'edit' ? 'Edit Plan' : 'Confirm Action'}</h2>
            <button className="modal-close" onClick={() => setModalState({ type: null, plan: null })}>×</button>
          </div>
          {modalState.type === 'create' || modalState.type === 'edit' ? (
            <form onSubmit={handleSubmit} className="modal-form">
              <div className="form-grid">
                <div className="form-group">
                  <label>Plan Name *</label>
                  <input type="text" value={formData.name} onChange={(e) => handleInputChange('name', e.target.value)} required />
                </div>
                <div className="form-group">
                  <label>Slug *</label>
                  <input type="text" value={formData.slug} onChange={(e) => handleInputChange('slug', e.target.value)} required />
                </div>
                <div className="form-group">
                  <label>Badge</label>
                  <input type="text" value={formData.badge ?? ''} onChange={(e) => handleInputChange('badge', e.target.value)} placeholder="e.g., Popular, Best Value" />
                </div>
                <div className="form-group">
                  <label>Billing Cycle *</label>
                  <select value={formData.billing_cycle} onChange={(e) => handleInputChange('billing_cycle', e.target.value)}>
                    <option value="monthly">Monthly</option>
                    <option value="yearly">Yearly</option>
                    <option value="one_time">One-time</option>
                    <option value="custom">Custom</option>
                  </select>
                </div>
                {formData.billing_cycle === 'custom' && (
                  <div className="form-group">
                    <label>Custom Duration (days)</label>
                    <input type="number" value={formData.custom_duration_days || ''} onChange={(e) => handleInputChange('custom_duration_days', parseInt(e.target.value))} min="1" max="3650" />
                  </div>
                )}
                <div className="form-group">
                  <label>Price *</label>
                  <input type="number" step="0.01" value={formData.price} onChange={(e) => handleInputChange('price', parseFloat(e.target.value))} required min="0" />
                </div>
                <div className="form-group">
                  <label>Compare at Price</label>
                  <input type="number" step="0.01" value={formData.compare_at_price ?? ''} onChange={(e) => handleInputChange('compare_at_price', parseFloat(e.target.value))} min="0" />
                </div>
                <div className="form-group">
                  <label>Currency</label>
                  <select value={formData.currency} onChange={(e) => handleInputChange('currency', e.target.value)}>
                    <option value="INR">INR</option>
                    <option value="USD">USD</option>
                  </select>
                </div>
                <div className="form-group">
                  <label>Sort Order</label>
                  <input type="number" value={formData.sort_order} onChange={(e) => handleInputChange('sort_order', parseInt(e.target.value))} />
                </div>
                <div className="form-group full-width">
                  <label>Description</label>
                  <textarea value={formData.description ?? ''} onChange={(e) => handleInputChange('description', e.target.value)} rows={3} />
                </div>
              </div>

              <div className="form-section">
                <h3>Limits</h3>
                <div className="limits-form">
                  {Object.entries(formData.limits_json || {}).map(([key, value]) => (
                    <div key={key} className="form-group">
                      <label>{key.replace(/_/g, ' ')}</label>
                      <input 
                        type="number" 
                        value={value} 
                        onChange={(e) => handleJsonChange('limits_json', key, parseInt(e.target.value))} 
                        min="0"
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div className="form-section">
                <h3>Features</h3>
                <div className="features-form">
                  {Object.entries(formData.features_json || {}).map(([key, value]) => (
                    <label key={key} className="feature-toggle">
                      <input 
                        type="checkbox" 
                        checked={value} 
                        onChange={(e) => handleJsonChange('features_json', key, e.target.checked)} 
                      />
                      <span>{key.replace(/_/g, ' ')}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="form-actions">
                <button type="button" className="btn btn-secondary" onClick={() => setModalState({ type: null, plan: null })}>Cancel</button>
                <button type="submit" className="btn btn-primary">{modalState.type === 'create' ? 'Create Plan' : 'Update Plan'}</button>
              </div>
            </form>
          ) : (
            <div className="modal-confirm">
              <p>Are you sure you want to {modalState.type} <strong>{modalState.plan?.name}</strong>?</p>
              <div className="form-actions">
                <button className="btn btn-secondary" onClick={() => setModalState({ type: null, plan: null })}>Cancel</button>
                <button className={`btn ${['delete', 'archive'].includes(modalState.type || '') ? 'btn-danger' : 'btn-primary'}`} onClick={handleSubmit}>
                  {modalState.type === 'archive' ? 'Archive' : 'Delete'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// Need to import CheckCircle and XCircle
import { CheckCircle, XCircle } from 'lucide-react';