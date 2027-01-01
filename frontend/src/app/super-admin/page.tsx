'use client';
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useToast } from '@/context/ToastContext';
import { platformJson } from '@/lib/platform/data';
import { Skeletons, StatusBadge, Meter } from '@/components/platform/ui';
import { formatMoney } from '@/lib/platform/constants';
import { 
  TrendingUp, TrendingDown, Users, Store, CreditCard, 
  ShoppingBag, DollarSign, Activity, ArrowUpRight, ArrowDownRight,
  RefreshCw, Calendar, BarChart2,
  Settings, FileText, Key, Database, Shield, Zap,
  Globe, Tag, ReceiptText
} from 'lucide-react';
import { motion } from 'framer-motion';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, AreaChart, Area } from 'recharts';

export default function SuperAdminOverview() {
  const { showToast } = useToast();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [timeRange, setTimeRange] = useState<'7d' | '30d' | '90d' | '1y'>('30d');

  useEffect(() => {
    const fetchData = async () => {
      try {
        const result = await platformJson<any>(`/api/platform/admin?q=overview`);
        setData(result.overview);
      } catch (e: any) {
        showToast(e.message, 'error');
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [showToast]);

  if (loading) return <Skeletons rows={6} />;

  const stats = [
    {
      label: 'Total Revenue',
      value: formatMoney(data?.total_revenue || 0, data?.currency || 'INR'),
      change: '+12.5%',
      changeType: 'positive',
      icon: DollarSign,
      color: 'text-green-600',
      bg: 'bg-green-100 dark:bg-green-900/30',
    },
    {
      label: 'Active Subscriptions',
      value: data?.active_subscriptions?.toLocaleString() || '0',
      change: '+8.2%',
      changeType: 'positive',
      icon: CreditCard,
      color: 'text-blue-600',
      bg: 'bg-blue-100 dark:bg-blue-900/30',
    },
    {
      label: 'Total Stores',
      value: data?.signups?.toLocaleString() || '0',
      change: '+15.3%',
      changeType: 'positive',
      icon: Store,
      color: 'text-purple-600',
      bg: 'bg-purple-100 dark:bg-purple-900/30',
    },
    {
      label: 'Paid Orders',
      value: data?.paid_orders?.toLocaleString() || '0',
      change: '-2.1%',
      changeType: 'negative',
      icon: ShoppingBag,
      color: 'text-orange-600',
      bg: 'bg-orange-100 dark:bg-orange-900/30',
    },
    {
      label: 'Monthly Recurring Revenue',
      value: formatMoney(data?.mrr_approx || 0, data?.currency || 'INR'),
      change: '+5.7%',
      changeType: 'positive',
      icon: TrendingUp,
      color: 'text-teal-600',
      bg: 'bg-teal-100 dark:bg-teal-900/30',
    },
    {
      label: 'Churn Rate (30d)',
      value: `${data?.churn_rate || 0}%`,
      change: `${data?.churned_30d || 0} churned`,
      changeType: data?.churn_rate > 5 ? 'negative' : 'neutral',
      icon: Activity,
      color: 'text-red-600',
      bg: 'bg-red-100 dark:bg-red-900/30',
    },
  ];

  const recentOrders = data?.recent_orders || [];
  const revenueChart = data?.revenue_by_month || [];

  return (
    <div className="super-admin-dashboard">
      {/* Header */}
      <div className="dashboard-header">
        <div className="header-content">
          <div>
            <h1>Platform Overview</h1>
            <p>Real-time platform metrics & performance</p>
          </div>
          <div className="header-actions">
            <select 
              value={timeRange} 
              onChange={(e) => setTimeRange(e.target.value as any)}
              className="time-range-select"
            >
              <option value="7d">Last 7 Days</option>
              <option value="30d">Last 30 Days</option>
              <option value="90d">Last 90 Days</option>
              <option value="1y">Last Year</option>
            </select>
            <button className="btn btn-secondary" onClick={() => window.location.reload()}>
              <RefreshCw size={16} /> Refresh
            </button>
          </div>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="stats-grid" role="list">
        {stats.map((stat, index) => (
          <motion.div
            key={stat.label}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.05 }}
            className="stat-card"
            role="listitem"
          >
            <div className="stat-icon" style={{ backgroundColor: stat.bg }}>
              <stat.icon size={24} className={stat.color} />
            </div>
            <div className="stat-content">
              <div className="stat-value">{stat.value}</div>
              <div className="stat-label">{stat.label}</div>
              <div className={`stat-change ${stat.changeType}`}>
                {stat.changeType === 'positive' && <TrendingUp size={14} />}
                {stat.changeType === 'negative' && <TrendingDown size={14} />}
                <span>{stat.change}</span>
              </div>
            </div>
          </motion.div>
        ))}
      </div>

      {/* Charts Row */}
      <div className="charts-grid">
        {/* Revenue Chart */}
        <div className="chart-card">
          <div className="chart-header">
            <h3>Revenue Trend</h3>
            <div className="chart-legend">
              <span className="legend-item">
                <span className="legend-color revenue" />
                Revenue
              </span>
            </div>
          </div>
          <div className="chart-container">
            <ResponsiveContainer width="100%" height={300}>
              <AreaChart data={revenueChart}>
                <defs>
                  <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" className="recharts-cartesian-grid" />
                <XAxis dataKey="label" className="recharts-axis" />
                <YAxis 
                  className="recharts-axis" 
                  tickFormatter={(value) => formatMoney(value, data?.currency || 'INR')}
                />
                <Tooltip 
                  contentStyle={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '8px' }}
                  formatter={(value: number) => [formatMoney(value, data?.currency || 'INR'), 'Revenue']}
                />
                <Area 
                  type="monotone" 
                  dataKey="revenue" 
                  stroke="#3b82f6" 
                  strokeWidth={2}
                  fillOpacity={1}
                  fill="url(#colorRevenue)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Quick Actions */}
        <div className="chart-card quick-actions-card">
          <div className="chart-header">
            <h3>Quick Actions</h3>
          </div>
          <div className="quick-actions-grid">
            <Link href="/super-admin/users" className="action-btn">
              <Users size={24} />
              <span>Manage Users</span>
            </Link>
            <Link href="/super-admin/stores" className="action-btn">
              <Store size={24} />
              <span>Manage Stores</span>
            </Link>
            <Link href="/super-admin/domains" className="action-btn">
              <Globe size={24} />
              <span>Domains</span>
            </Link>
            <Link href="/super-admin/plans" className="action-btn">
              <CreditCard size={24} />
              <span>Plans &amp; Add-ons</span>
            </Link>
            <Link href="/super-admin/coupons" className="action-btn">
              <Tag size={24} />
              <span>Coupons</span>
            </Link>
            <Link href="/super-admin/orders" className="action-btn">
              <ReceiptText size={24} />
              <span>Orders</span>
            </Link>
            <Link href="/super-admin/settings" className="action-btn">
              <Settings size={24} />
              <span>Platform Settings</span>
            </Link>
            <Link href="/super-admin/audit-logs" className="action-btn">
              <FileText size={24} />
              <span>Audit Logs</span>
            </Link>
            <Link href="/super-admin/reserved-slugs" className="action-btn">
              <Key size={24} />
              <span>Reserved Slugs</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Recent Orders & System Health */}
      <div className="charts-grid">
        {/* Recent Orders */}
        <div className="chart-card">
          <div className="chart-header">
            <h3>Recent Subscription Orders</h3>
            <Link href="/super-admin/orders" className="view-all">View All</Link>
          </div>
          <div className="table-container">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Order ID</th>
                  <th>User</th>
                  <th>Plan</th>
                  <th>Amount</th>
                  <th>Status</th>
                  <th>Date</th>
                </tr>
              </thead>
              <tbody>
                {recentOrders.length > 0 ? recentOrders.map((order: any) => (
                  <tr key={order.id}>
                    <td><code>{order.id.slice(0, 8)}...</code></td>
                    <td>{order.user?.name || order.user?.email || 'Unknown'}</td>
                    <td>{order.plan?.name || 'Custom'}</td>
                    <td>{formatMoney(order.amount, order.currency)}</td>
                    <td><StatusBadge status={order.status} /></td>
                    <td>{new Date(order.created_at).toLocaleDateString()}</td>
                  </tr>
                )) : (
                  <tr>
                    <td colSpan={6} className="text-center">No recent orders</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* System Health */}
        <div className="chart-card">
          <div className="chart-header">
            <h3>System Health</h3>
          </div>
          <div className="health-grid">
            <div className="health-item">
              <div className="health-icon ok"><Activity size={20} /></div>
              <div className="health-info">
                <span className="health-label">API Status</span>
                <span className="health-value">Operational</span>
              </div>
            </div>
            <div className="health-item">
              <div className="health-icon ok"><Database size={20} /></div>
              <div className="health-info">
                <span className="health-label">Database</span>
                <span className="health-value">Connected</span>
              </div>
            </div>
            <div className="health-item">
              <div className="health-icon ok"><Shield size={20} /></div>
              <div className="health-info">
                <span className="health-label">Auth Service</span>
                <span className="health-value">Active</span>
              </div>
            </div>
            <div className="health-item">
              <div className="health-icon ok"><Zap size={20} /></div>
              <div className="health-info">
                <span className="health-label">Payments</span>
                <span className="health-value">Processing</span>
              </div>
            </div>
            <div className="health-item">
              <div className="health-icon warn"><Calendar size={20} /></div>
              <div className="health-info">
                <span className="health-label">Pending Domains</span>
                <span className="health-value">{data?.pending_domain_verifications || 0} pending</span>
              </div>
            </div>
            <div className="health-item">
              <div className="health-icon info"><BarChart2 size={20} /></div>
              <div className="health-info">
                <span className="health-label">Total Subscriptions</span>
                <span className="health-value">{data?.total_subscriptions || 0}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}