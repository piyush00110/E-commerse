'use client';
import React, { useCallback, useEffect, useState } from 'react';
import { useToast } from '@/context/ToastContext';
import { platformJson } from '@/lib/platform/data';
import { Skeletons } from '@/components/platform/ui';
import { formatMoney } from '@/lib/platform/constants';
import { TrendingUp, TrendingDown, ShoppingBag, Users, DollarSign, Download, RefreshCw } from 'lucide-react';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  BarChart, Bar, PieChart, Pie, Cell, Legend,
} from 'recharts';

interface AnalyticsData {
  overview: {
    total_revenue: number;
    total_orders: number;
    total_customers: number;
    avg_order_value: number;
    conversion_rate: number;
    revenue_change: number;
    orders_change: number;
    customers_change: number;
    aov_change: number;
  };
  revenue_chart: Array<{ date: string; revenue: number; orders: number }>;
  top_products: Array<{ name: string; revenue: number; quantity: number; orders: number }>;
  top_categories: Array<{ name: string; revenue: number; orders: number }>;
  order_status: Array<{ status: string; count: number; revenue: number }>;
  currency: string;
}

const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#06b6d4', '#84cc16'];
const RANGE_LABELS: Record<string, string> = { '7d': 'Last 7 Days', '30d': 'Last 30 Days', '90d': 'Last 90 Days', '1y': 'Last Year' };

export default function DashboardAnalytics() {
  const { showToast } = useToast();
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [timeRange, setTimeRange] = useState<'7d' | '30d' | '90d' | '1y'>('30d');

  const fetchAnalytics = useCallback(async (range = timeRange) => {
    setLoading(true);
    try {
      const result = await platformJson<AnalyticsData>(`/api/platform/analytics?range=${range}`);
      setData(result);
    } catch (e: any) {
      showToast(e.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast, timeRange]);

  useEffect(() => { fetchAnalytics(timeRange); }, [timeRange, fetchAnalytics]);

  const exportCsv = () => {
    if (!data) return;
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows: string[] = [];
    rows.push('Metric,Value');
    rows.push(['Total Revenue', data.overview.total_revenue].map(esc).join(','));
    rows.push(['Total Orders', data.overview.total_orders].map(esc).join(','));
    rows.push(['Customers', data.overview.total_customers].map(esc).join(','));
    rows.push(['Avg Order Value', data.overview.avg_order_value].map(esc).join(','));
    rows.push('');
    rows.push('Date,Revenue,Orders');
    for (const p of data.revenue_chart) rows.push([p.date, p.revenue, p.orders].map(esc).join(','));
    rows.push('');
    rows.push('Product,Revenue,Quantity,Orders');
    for (const p of data.top_products) rows.push([p.name, p.revenue, p.quantity, p.orders].map(esc).join(','));
    rows.push('');
    rows.push('Category,Revenue,Orders');
    for (const c of data.top_categories) rows.push([c.name, c.revenue, c.orders].map(esc).join(','));
    const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `analytics-${timeRange}-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('Analytics exported as CSV', 'success');
  };

  if (loading && !data) return <Skeletons rows={6} />;
  if (!data) {
    return (
      <div className="store-admin-page">
        <div className="page-header"><div><h1>Analytics</h1><p>Track your store&apos;s performance and growth</p></div></div>
        <div className="section-card" style={{ textAlign: 'center', padding: 40 }}>
          <p className="text-muted">No analytics data available yet.</p>
          <button type="button" className="btn btn-primary" onClick={() => fetchAnalytics()}>
            <RefreshCw size={16} /> Retry
          </button>
        </div>
      </div>
    );
  }

  const o = data.overview;
  const change = (v: number) => (
    <div className={`stat-change ${v >= 0 ? 'positive' : 'negative'}`}>
      {v >= 0 ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
      <span>{Math.abs(v)}%</span>
    </div>
  );

  return (
    <div className="store-admin-page">
      <div className="page-header">
        <div>
          <h1>Analytics</h1>
          <p>Track your store&apos;s performance and growth</p>
        </div>
        <div className="header-actions">
          <select value={timeRange} onChange={(e) => setTimeRange(e.target.value as typeof timeRange)} className="filter-select">
            {Object.entries(RANGE_LABELS).map(([v, label]) => <option key={v} value={v}>{label}</option>)}
          </select>
          <button type="button" className="btn btn-secondary" onClick={() => fetchAnalytics()}>
            <RefreshCw size={18} /> Refresh
          </button>
          <button type="button" className="btn btn-secondary" onClick={exportCsv}>
            <Download size={18} /> Export
          </button>
        </div>
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-icon bg-blue-100 dark:bg-blue-900/30 text-blue-600"><DollarSign size={24} /></div>
          <div className="stat-content">
            <div className="stat-value">{formatMoney(o.total_revenue, data.currency)}</div>
            <div className="stat-label">Total Revenue</div>
            {change(o.revenue_change)}
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon bg-green-100 dark:bg-green-900/30 text-green-600"><ShoppingBag size={24} /></div>
          <div className="stat-content">
            <div className="stat-value">{o.total_orders.toLocaleString()}</div>
            <div className="stat-label">Total Orders</div>
            {change(o.orders_change)}
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon bg-purple-100 dark:bg-purple-900/30 text-purple-600"><Users size={24} /></div>
          <div className="stat-content">
            <div className="stat-value">{o.total_customers.toLocaleString()}</div>
            <div className="stat-label">Customers</div>
            {change(o.customers_change)}
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon bg-orange-100 dark:bg-orange-900/30 text-orange-600"><DollarSign size={24} /></div>
          <div className="stat-content">
            <div className="stat-value">{formatMoney(o.avg_order_value, data.currency)}</div>
            <div className="stat-label">Avg Order Value</div>
            {change(o.aov_change)}
          </div>
        </div>
      </div>

      <div className="charts-grid">
        <div className="chart-card" style={{ gridColumn: 'span 2' }}>
          <div className="chart-header">
            <h3>Revenue &amp; Orders Trend</h3>
            <div className="chart-legend">
              <span className="legend-item"><span className="legend-color" style={{ background: '#3b82f6' }} /> Revenue</span>
              <span className="legend-item"><span className="legend-color" style={{ background: '#10b981' }} /> Orders</span>
            </div>
          </div>
          <div className="chart-container" style={{ height: 300 }}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data.revenue_chart} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                <XAxis dataKey="date" tick={{ fill: 'var(--text-secondary)', fontSize: 11 }} interval="preserveStartEnd" />
                <YAxis yAxisId="left" tick={{ fill: 'var(--text-secondary)', fontSize: 11 }} />
                <YAxis yAxisId="right" orientation="right" tick={{ fill: 'var(--text-secondary)', fontSize: 11 }} />
                <Tooltip
                  contentStyle={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '8px' }}
                  formatter={(value: number, name: string) => [
                    name === 'revenue' ? formatMoney(value, data.currency) : value,
                    name === 'revenue' ? 'Revenue' : 'Orders',
                  ]}
                />
                <Legend />
                <Line yAxisId="left" type="monotone" dataKey="revenue" stroke="#3b82f6" strokeWidth={2} dot={false} name="Revenue" />
                <Line yAxisId="right" type="monotone" dataKey="orders" stroke="#10b981" strokeWidth={2} dot={false} name="Orders" />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="chart-card">
          <div className="chart-header"><h3>Revenue by Category</h3></div>
          <div className="chart-container" style={{ height: 300 }}>
            {data.top_categories.length === 0 ? (
              <p className="text-muted" style={{ textAlign: 'center', paddingTop: 120 }}>No sales in this period</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={data.top_categories}
                    cx="50%"
                    cy="50%"
                    innerRadius={55}
                    outerRadius={90}
                    paddingAngle={2}
                    dataKey="revenue"
                    nameKey="name"
                    label={({ percent }) => `${Math.round((percent || 0) * 100)}%`}
                    labelLine={false}
                  >
                    {data.top_categories.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                  </Pie>
                  <Tooltip
                    contentStyle={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '8px' }}
                    formatter={(v: number) => [formatMoney(v, data.currency), 'Revenue']}
                  />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      <div className="charts-grid">
        <div className="chart-card" style={{ gridColumn: 'span 2' }}>
          <div className="chart-header"><h3>Top Products by Revenue</h3></div>
          <div className="chart-container" style={{ height: 340 }}>
            {data.top_products.length === 0 ? (
              <p className="text-muted" style={{ textAlign: 'center', paddingTop: 140 }}>No product sales in this period</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.top_products} layout="vertical" margin={{ top: 10, right: 30, left: 100, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.3} vertical={false} />
                  <XAxis type="number" tick={{ fill: 'var(--text-secondary)', fontSize: 11 }} />
                  <YAxis type="category" dataKey="name" tick={{ fill: 'var(--text)', fontSize: 11 }} width={100} />
                  <Tooltip
                    contentStyle={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '8px' }}
                    formatter={(v: number) => [formatMoney(v, data.currency), 'Revenue']}
                  />
                  <Bar dataKey="revenue" fill="#3b82f6" radius={[0, 4, 4, 0]} maxBarSize={40} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="chart-card">
          <div className="chart-header"><h3>Orders by Status</h3></div>
          <div className="table-container" style={{ maxHeight: 340, overflow: 'auto' }}>
            <table className="data-table">
              <thead>
                <tr><th>Status</th><th>Orders</th><th>Revenue</th></tr>
              </thead>
              <tbody>
                {data.order_status.map((s, i) => (
                  <tr key={s.status}>
                    <td>
                      <div className="source-cell">
                        <span className="source-dot" style={{ background: COLORS[i % COLORS.length] }} />
                        <span style={{ textTransform: 'capitalize' }}>{s.status}</span>
                      </div>
                    </td>
                    <td>{s.count}</td>
                    <td>{formatMoney(s.revenue, data.currency)}</td>
                  </tr>
                ))}
                {data.order_status.length === 0 && (
                  <tr><td colSpan={3} className="text-center">No orders in this period</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
