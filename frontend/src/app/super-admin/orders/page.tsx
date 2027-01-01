'use client';
import React, { useCallback, useEffect, useState } from 'react';
import { useToast } from '@/context/ToastContext';
import { platformJson, platformFetch } from '@/lib/platform/data';
import { Skeletons, StatusBadge } from '@/components/platform/ui';
import { formatMoney } from '@/lib/platform/constants';
import { Search, RefreshCw, ReceiptText, DollarSign, CreditCard } from 'lucide-react';

interface OrderRow {
  id: string;
  user_id: string;
  plan_id: string | null;
  amount: number;
  currency: string;
  coupon_code: string | null;
  discount_amount: number | null;
  payment_provider: string | null;
  payment_id: string | null;
  status: string;
  created_at: string;
  custom_config_json?: Record<string, any> | null;
  user?: { name?: string; email?: string } | null;
  plan?: { name?: string } | null;
}

const STATUSES = ['pending', 'paid', 'failed', 'refunded', 'cancelled'];

export default function SuperAdminOrders() {
  const { showToast } = useToast();
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ q: 'orders', status: statusFilter });
      const result = await platformJson<any>(`/api/platform/admin?${params}`);
      setOrders(result.orders || []);
    } catch (e: any) {
      showToast(e.message || 'Failed to load orders', 'error');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, showToast]);

  useEffect(() => { load(); }, [load]);

  const setStatus = async (order: OrderRow, status: string) => {
    try {
      await platformFetch('/api/platform/admin?q=orders', {
        method: 'PATCH',
        body: JSON.stringify({ id: order.id, status }),
      });
      showToast(`Order marked ${status}`, 'success');
      load();
    } catch (e: any) {
      showToast(e.message || 'Update failed', 'error');
    }
  };

  const filtered = search.trim()
    ? orders.filter((o) => {
        const q = search.trim().toLowerCase();
        return (
          o.id.toLowerCase().includes(q) ||
          (o.user?.email || '').toLowerCase().includes(q) ||
          (o.user?.name || '').toLowerCase().includes(q) ||
          (o.payment_id || '').toLowerCase().includes(q) ||
          (o.coupon_code || '').toLowerCase().includes(q)
        );
      })
    : orders;

  const paidTotal = orders.filter((o) => o.status === 'paid')
    .reduce((sum, o) => sum + Number(o.amount || 0), 0);
  const paidCount = orders.filter((o) => o.status === 'paid').length;

  return (
    <div className="super-admin-page">
      <div className="page-header">
        <div>
          <h1>Subscription Orders</h1>
          <p>Every payment, invoice and manual order across the entire platform</p>
        </div>
        <div className="header-actions">
          <button className="btn btn-secondary" onClick={load} disabled={loading}>
            <RefreshCw size={16} /> Refresh
          </button>
        </div>
      </div>

      <div className="stats-grid" role="list">
        <div className="stat-card" role="listitem">
          <div className="stat-icon"><ReceiptText size={22} /></div>
          <div className="stat-content">
            <div className="stat-value">{orders.length}</div>
            <div className="stat-label">Orders (filtered)</div>
          </div>
        </div>
        <div className="stat-card" role="listitem">
          <div className="stat-icon"><DollarSign size={22} /></div>
          <div className="stat-content">
            <div className="stat-value">{formatMoney(paidTotal, orders[0]?.currency || 'INR')}</div>
            <div className="stat-label">Paid revenue</div>
          </div>
        </div>
        <div className="stat-card" role="listitem">
          <div className="stat-icon"><CreditCard size={22} /></div>
          <div className="stat-content">
            <div className="stat-value">{paidCount}</div>
            <div className="stat-label">Paid orders</div>
          </div>
        </div>
      </div>

      <div className="filters-bar">
        <div className="search-box">
          <Search size={18} />
          <input
            type="search"
            placeholder="Search customer, payment id, coupon..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} aria-label="Order status">
          <option value="all">All statuses</option>
          {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>

      {loading ? <Skeletons rows={6} /> : (
        <div className="table-container">
          <table className="data-table">
            <thead>
              <tr>
                <th>Order</th>
                <th>Customer</th>
                <th>Plan</th>
                <th>Amount</th>
                <th>Provider</th>
                <th>Status</th>
                <th>Created</th>
                <th>Set Status</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((o) => (
                <tr key={o.id}>
                  <td>
                    <code title={o.id}>{o.id.slice(0, 8)}…</code>
                    {o.coupon_code && <div><small className="text-muted">Coupon: {o.coupon_code}</small></div>}
                    {o.custom_config_json && Object.keys(o.custom_config_json).length > 0 && (
                      <div><small className="text-muted">{JSON.stringify(o.custom_config_json).slice(0, 48)}</small></div>
                    )}
                  </td>
                  <td>
                    <div>{o.user?.name || '—'}</div>
                    <small className="text-muted">{o.user?.email || o.user_id.slice(0, 8)}</small>
                  </td>
                  <td>{o.plan?.name || 'Custom'}</td>
                  <td>
                    {formatMoney(Number(o.amount || 0), o.currency || 'INR')}
                    {Number(o.discount_amount || 0) > 0 && (
                      <div><small className="text-muted">−{formatMoney(Number(o.discount_amount), o.currency || 'INR')}</small></div>
                    )}
                  </td>
                  <td>{o.payment_provider || '—'}{o.payment_id && <div><small className="text-muted">{o.payment_id}</small></div>}</td>
                  <td><StatusBadge status={o.status} /></td>
                  <td>{new Date(o.created_at).toLocaleDateString()}</td>
                  <td>
                    <select
                      value={o.status}
                      onChange={(e) => setStatus(o, e.target.value)}
                      aria-label={`Update status for order ${o.id.slice(0, 8)}`}
                    >
                      {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr><td colSpan={8} className="text-center">No subscription orders yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
