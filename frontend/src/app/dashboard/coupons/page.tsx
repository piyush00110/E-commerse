'use client';
import React, { useEffect, useMemo, useState } from 'react';
import { useToast } from '@/context/ToastContext';
import { platformJson } from '@/lib/platform/data';
import { Skeletons, StatusBadge } from '@/components/platform/ui';
import { formatMoney } from '@/lib/platform/constants';
import { Search, Copy, Percent, DollarSign, Calendar, RefreshCw, Tag } from 'lucide-react';

interface PublicCoupon {
  code: string;
  description: string | null;
  discount_type: 'percentage' | 'fixed';
  discount_value: number;
  currency: string;
  expires_at: string | null;
  plan_ids: string[] | null;
}

interface Plan {
  id: string;
  name: string;
}

export default function DashboardCoupons() {
  const { showToast } = useToast();
  const [coupons, setCoupons] = useState<PublicCoupon[]>([]);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'percentage' | 'fixed'>('all');

  const fetchCoupons = async () => {
    setLoading(true);
    try {
      const result = await platformJson<{ coupons: PublicCoupon[] }>('/api/platform/coupons/public');
      setCoupons(result.coupons || []);
    } catch (e: any) {
      showToast(e.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCoupons();
    platformJson<{ plans: Plan[] }>('/api/platform/plans')
      .then((r) => setPlans(r.plans || []))
      .catch(() => undefined);
  }, []);

  const filtered = useMemo(() => coupons.filter((c) => {
    const q = search.trim().toLowerCase();
    const matchesSearch = !q || c.code.toLowerCase().includes(q) || (c.description || '').toLowerCase().includes(q);
    const matchesType = typeFilter === 'all' || c.discount_type === typeFilter;
    return matchesSearch && matchesType;
  }), [coupons, search, typeFilter]);

  const copyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      showToast(`Code ${code} copied`, 'success');
    } catch {
      showToast('Could not copy code — copy it manually', 'error');
    }
  };

  if (loading) return <Skeletons rows={5} />;

  return (
    <div className="store-admin-page">
      <div className="page-header">
        <div>
          <h1>Promo Codes</h1>
          <p>Active platform promotions you can share with your customers at checkout</p>
        </div>
        <button type="button" className="btn btn-secondary" onClick={fetchCoupons}>
          <RefreshCw size={18} /> Refresh
        </button>
      </div>

      <div className="stats-row">
        <div className="stat-mini">
          <span className="stat-value">{coupons.length}</span>
          <span className="stat-label">Active Offers</span>
        </div>
        <div className="stat-mini">
          <span className="stat-value">{coupons.filter((c) => c.discount_type === 'percentage').length}</span>
          <span className="stat-label">Percentage Off</span>
        </div>
        <div className="stat-mini">
          <span className="stat-value">{coupons.filter((c) => c.discount_type === 'fixed').length}</span>
          <span className="stat-label">Fixed Discount</span>
        </div>
        <div className="stat-mini">
          <span className="stat-value">{coupons.filter((c) => c.expires_at).length}</span>
          <span className="stat-label">Limited Time</span>
        </div>
      </div>

      <div className="filters-bar">
        <div className="search-box">
          <Search size={18} />
          <input type="search" placeholder="Search promo codes..." value={search} onChange={(e) => setSearch(e.target.value)} className="search-input" />
        </div>
        <div className="filter-group">
          <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value as typeof typeFilter)} className="filter-select">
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
              <th>Expires</th>
              <th>Applicable Plans</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((coupon) => (
              <tr key={coupon.code}>
                <td>
                  <div className="coupon-code-cell">
                    <code>{coupon.code}</code>
                    <button type="button" className="copy-btn" onClick={() => copyCode(coupon.code)} title="Copy code" aria-label={`Copy ${coupon.code}`}>
                      <Copy size={14} />
                    </button>
                    {coupon.description && <span className="text-muted" style={{ marginLeft: 8, fontSize: 12 }}>{coupon.description}</span>}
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
                  {coupon.expires_at ? (
                    <>
                      <Calendar size={14} />
                      <span> {new Date(coupon.expires_at).toLocaleDateString()}</span>
                    </>
                  ) : (
                    <span className="text-muted">No expiry</span>
                  )}
                </td>
                <td>
                  {!coupon.plan_ids || coupon.plan_ids.length === 0 ? (
                    <span className="text-muted">All plans</span>
                  ) : (
                    <div className="plan-tags">
                      {coupon.plan_ids.map((pid) => (
                        <span key={pid} className="plan-tag">{plans.find((p) => p.id === pid)?.name || 'Plan'}</span>
                      ))}
                    </div>
                  )}
                </td>
                <td><StatusBadge status="active" /></td>
                <td>
                  <button type="button" className="btn btn-sm btn-secondary" onClick={() => copyCode(coupon.code)}>
                    <Copy size={14} /> Copy
                  </button>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={7} className="text-center">
                  <Tag size={20} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                  No active promo codes right now
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <p className="text-muted" style={{ marginTop: 16, fontSize: 13 }}>
        Platform-wide promo codes are created and managed by the platform owner in Super Admin → Coupons.
      </p>
    </div>
  );
}
